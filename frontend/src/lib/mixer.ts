export type TakeRef = {
  id: string
  start: number
  end: number
  url: string
  gain: number
  speakerId: string
  bands?: { low: number; mid: number; high: number }
}

export type SpeakerRef = {
  id: string
  url: string
}

export type MixerMode = 'mix' | 'record'

export type MixerHandle = {
  detach: () => void
  setMode: (next: MixerMode) => void
  setBedGain: (gain: number) => void
  setVoiceGain: (gain: number) => void
  addTake: (take: TakeRef) => Promise<void>
  stopTakes: () => void
}

export const MIX_GAIN_MAX = 2

export function clampMixGain(value: number): number {
  if (!Number.isFinite(value)) return 1
  return Math.min(MIX_GAIN_MAX, Math.max(0, value))
}

type LoadedTake = TakeRef & { buf: AudioBuffer }

const FADE = 0.02
const MUTE_PAD = 0.14

async function decodeUrl(ctx: AudioContext, url: string): Promise<AudioBuffer> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`audio ${res.status}`)
  const raw = await res.arrayBuffer()
  return ctx.decodeAudioData(raw)
}

function sameVoice(takeId: string, voiceId: string, firstId: string): boolean {
  if (takeId === voiceId) return true
  if (takeId === 'all') return voiceId === firstId
  if (voiceId === 'all') return true
  return false
}

export type TimeWindow = { start: number; end: number }

function mergeWindows(ranges: TimeWindow[], duration: number): TimeWindow[] {
  const raw = ranges
    .map((win) => ({
      start: Math.max(0, win.start - MUTE_PAD),
      end: Math.min(duration, win.end + MUTE_PAD),
    }))
    .sort((a, b) => a.start - b.start)
  const out: { start: number; end: number }[] = []
  for (const win of raw) {
    const last = out[out.length - 1]
    if (!last || win.start > last.end + 0.01) out.push({ ...win })
    else last.end = Math.max(last.end, win.end)
  }
  return out
}

function invertWindows(duration: number, covers: { start: number; end: number }[]): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = []
  let cursor = 0
  for (const win of covers) {
    if (win.start > cursor + 0.01) out.push({ start: cursor, end: win.start })
    cursor = Math.max(cursor, win.end)
  }
  if (cursor < duration - 0.01) out.push({ start: cursor, end: duration })
  return out
}

function db(lin: number): number {
  return 20 * Math.log10(Math.max(0.05, lin))
}

export async function attachMixer(
  video: HTMLVideoElement,
  opts: {
    bedsUrl: string
    speakers: SpeakerRef[]
    takes: TakeRef[]
    keepOriginal?: boolean
  },
): Promise<MixerHandle> {
  const ctx = new AudioContext()
  if (ctx.state === 'suspended') await ctx.resume()

  video.muted = true
  video.volume = 0
  const beds = await decodeUrl(ctx, opts.bedsUrl)
  const voices: { id: string; buf: AudioBuffer }[] = []
  if (opts.keepOriginal !== false) {
    for (const speaker of opts.speakers) {
      try {
        voices.push({ id: speaker.id, buf: await decodeUrl(ctx, speaker.url) })
      } catch {
        /* stem fehlt */
      }
    }
    if (!voices.length && opts.speakers[0]) {
      const fallback = opts.speakers[0].url.replace(/\/stems\/speaker\/[^/]+$/, '/stems/vocals')
      voices.push({ id: 'all', buf: await decodeUrl(ctx, fallback.includes('/stems/vocals') ? fallback : opts.speakers[0].url) })
    }
  }
  const loaded: LoadedTake[] = []
  for (const take of opts.takes) {
    try {
      loaded.push({ ...take, buf: await decodeUrl(ctx, take.url) })
    } catch {
      /* take fehlt */
    }
  }

  let mode: MixerMode = 'mix'
  const nodes: AudioBufferSourceNode[] = []

  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -2
  limiter.knee.value = 3
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.1
  limiter.connect(ctx.destination)

  const bedBus = ctx.createGain()
  bedBus.gain.value = 1
  bedBus.connect(ctx.destination)
  const voiceBus = ctx.createGain()
  voiceBus.gain.value = 1
  voiceBus.connect(limiter)

  const setBus = (node: GainNode, gain: number) => {
    node.gain.setTargetAtTime(clampMixGain(gain), ctx.currentTime, 0.02)
  }

  const stopTakes = () => {
    for (const node of nodes) {
      try {
        node.stop()
      } catch {
        /* already stopped */
      }
    }
    nodes.length = 0
  }

  const playSlice = (
    buf: AudioBuffer,
    startSec: number,
    endSec: number,
    when: number,
    offset: number,
    level: number,
    bands?: { low: number; mid: number; high: number },
    bus: AudioNode = ctx.destination,
  ) => {
    const span = Math.max(0, endSec - startSec)
    if (span <= 0.01 || offset >= buf.duration) return
    const node = ctx.createBufferSource()
    node.buffer = buf
    const gain = ctx.createGain()
    const fade = Math.min(FADE, span / 3)
    gain.gain.setValueAtTime(0, when)
    gain.gain.linearRampToValueAtTime(level, when + fade)
    const stopAt = when + Math.min(span, buf.duration - offset)
    gain.gain.setValueAtTime(level, Math.max(when + fade, stopAt - fade))
    gain.gain.linearRampToValueAtTime(0, stopAt)
    let tail: AudioNode = node
    if (bands) {
      const low = ctx.createBiquadFilter()
      low.type = 'lowshelf'
      low.frequency.value = 250
      low.gain.value = db(bands.low)
      const mid = ctx.createBiquadFilter()
      mid.type = 'peaking'
      mid.frequency.value = 1200
      mid.Q.value = 0.7
      mid.gain.value = db(bands.mid)
      const high = ctx.createBiquadFilter()
      high.type = 'highshelf'
      high.frequency.value = 3500
      high.gain.value = db(bands.high)
      tail.connect(low)
      low.connect(mid)
      mid.connect(high)
      tail = high
    }
    tail.connect(gain)
    gain.connect(bus)
    node.start(when, offset)
    node.stop(stopAt)
    nodes.push(node)
  }

  const schedule = () => {
    stopTakes()
    const vt = video.currentTime
    const now = ctx.currentTime
    playSlice(beds, vt, beds.duration, now, vt, 1, undefined, bedBus)
    if (mode === 'record') {
      return
    }
    if (opts.keepOriginal !== false) {
      const firstId = voices[0]?.id ?? 'all'
      for (const voice of voices) {
        const mine = loaded.filter((take) => sameVoice(take.speakerId, voice.id, firstId))
        const voiceMute = mergeWindows(
          mine.map((take) => ({
            start: take.start,
            end: Math.max(take.end, take.start + take.buf.duration),
          })),
          voice.buf.duration,
        )
        for (const win of invertWindows(voice.buf.duration, voiceMute)) {
          if (win.end <= vt) continue
          const start = Math.max(win.start, vt)
          playSlice(voice.buf, start, win.end, now + (start - vt), start, 1)
        }
      }
    }
    for (const take of loaded) {
      const offset = take.start - vt
      if (offset + take.buf.duration <= 0) continue
      const when = offset >= 0 ? now + offset : now
      const bufOff = offset >= 0 ? 0 : -offset
      const end = take.start + take.buf.duration
      playSlice(take.buf, take.start + bufOff, end, when, bufOff, take.gain, take.bands, voiceBus)
    }
  }

  const onPlay = () => {
    void ctx.resume()
    schedule()
  }
  const onPause = () => stopTakes()
  const onSeeked = () => {
    stopTakes()
    if (!video.paused) schedule()
  }

  video.addEventListener('play', onPlay)
  video.addEventListener('pause', onPause)
  video.addEventListener('seeked', onSeeked)

  return {
    stopTakes,
    setMode(next) {
      mode = next
      stopTakes()
      if (!video.paused) schedule()
    },
    setBedGain(gain) {
      setBus(bedBus, gain)
    },
    setVoiceGain(gain) {
      setBus(voiceBus, gain)
    },
    async addTake(take) {
      const next = { ...take, buf: await decodeUrl(ctx, take.url) }
      const at = loaded.findIndex((item) => item.id === take.id)
      if (at >= 0) loaded[at] = next
      else loaded.push(next)
    },
    detach() {
      video.removeEventListener('play', onPlay)
      video.removeEventListener('pause', onPause)
      video.removeEventListener('seeked', onSeeked)
      stopTakes()
      video.muted = false
      void ctx.close()
    },
  }
}
