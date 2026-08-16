import { rms } from './peaks'
import { encodeWav } from './wav'

const CAPTURE = `
class TakeCap extends AudioWorkletProcessor {
  constructor() {
    super()
    this.armed = false
    this.chunks = []
    this.port.onmessage = (e) => {
      if (e.data === 'on') this.armed = true
      if (e.data === 'off') {
        this.armed = false
        let n = 0
        for (const c of this.chunks) n += c.length
        const out = new Float32Array(n)
        let o = 0
        for (const c of this.chunks) {
          out.set(c, o)
          o += c.length
        }
        this.chunks = []
        this.port.postMessage(out, [out.buffer])
      }
    }
  }
  process(inputs) {
    if (!this.armed) return true
    const ch = inputs[0] && inputs[0][0]
    if (ch && ch.length) this.chunks.push(Float32Array.from(ch))
    return true
  }
}
registerProcessor('take-cap', TakeCap)
`

function pickMime(): string {
  const options = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']
  return options.find((type) => MediaRecorder.isTypeSupported(type)) ?? ''
}

export function waitSeek(video: HTMLVideoElement, target: number): Promise<void> {
  return new Promise((resolve) => {
    if (Math.abs(video.currentTime - target) < 0.08) {
      resolve()
      return
    }
    const done = () => {
      video.removeEventListener('seeked', done)
      window.clearTimeout(timer)
      resolve()
    }
    const timer = window.setTimeout(done, 500)
    video.addEventListener('seeked', done)
  })
}

async function openMic(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
      channelCount: 1,
    },
  })
}

type Cap = {
  start: () => void
  stop: () => Promise<Blob>
  close: () => void
}

async function workletCap(stream: MediaStream, onLevel?: (level: number) => void): Promise<Cap> {
  const ctx = new AudioContext()
  if (ctx.state === 'suspended') await ctx.resume()
  const url = URL.createObjectURL(new Blob([CAPTURE], { type: 'text/javascript' }))
  try {
    await ctx.audioWorklet.addModule(url)
  } finally {
    URL.revokeObjectURL(url)
  }
  const src = ctx.createMediaStreamSource(stream)
  const node = new AudioWorkletNode(ctx, 'take-cap')
  const silent = ctx.createGain()
  silent.gain.value = 0
  const analyser = ctx.createAnalyser()
  analyser.fftSize = 512
  const samples = new Float32Array(analyser.fftSize)
  src.connect(node)
  src.connect(analyser)
  node.connect(silent)
  silent.connect(ctx.destination)

  let meter = 0
  const tick = () => {
    analyser.getFloatTimeDomainData(samples)
    onLevel?.(rms(samples))
    meter = requestAnimationFrame(tick)
  }

  return {
    start() {
      node.port.postMessage('on')
      meter = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(meter)
      return new Promise<Blob>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('Aufnahme leer')), 800)
        node.port.onmessage = (event: MessageEvent<Float32Array>) => {
          window.clearTimeout(timer)
          const pcm = event.data
          if (!pcm || pcm.length < 160) {
            reject(new Error('Aufnahme leer'))
            return
          }
          resolve(encodeWav(pcm, ctx.sampleRate))
        }
        node.port.postMessage('off')
      })
    },
    close() {
      cancelAnimationFrame(meter)
      src.disconnect()
      node.disconnect()
      void ctx.close()
    },
  }
}

function recorderCap(stream: MediaStream, onLevel?: (level: number) => void): Cap {
  const mime = pickMime()
  const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream)
  const chunks: Blob[] = []
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  })
  const audioCtx = new AudioContext()
  const source = audioCtx.createMediaStreamSource(stream)
  const analyser = audioCtx.createAnalyser()
  analyser.fftSize = 512
  source.connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  let meter = 0
  const tick = () => {
    analyser.getFloatTimeDomainData(samples)
    onLevel?.(rms(samples))
    meter = requestAnimationFrame(tick)
  }
  return {
    start() {
      recorder.start()
      meter = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(meter)
      return new Promise<Blob>((resolve, reject) => {
        recorder.addEventListener(
          'stop',
          () => {
            void audioCtx.close()
            if (chunks.length === 0) {
              reject(new Error('Aufnahme leer'))
              return
            }
            resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
          },
          { once: true },
        )
        if (recorder.state === 'recording') recorder.stop()
        else reject(new Error('Aufnahme leer'))
      })
    },
    close() {
      cancelAnimationFrame(meter)
      if (recorder.state === 'recording') recorder.stop()
      void audioCtx.close()
    },
  }
}

export async function recordOverLine(
  video: HTMLVideoElement,
  start: number,
  end: number,
  onLevel?: (ratio: number, level: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')

  const stream = await openMic()
  if (signal?.aborted) {
    stream.getTracks().forEach((track) => track.stop())
    throw new DOMException('Aborted', 'AbortError')
  }

  let level = 0
  let cap: Cap
  try {
    cap = await workletCap(stream, (next) => {
      level = next
    })
  } catch {
    cap = recorderCap(stream, (next) => {
      level = next
    })
  }

  const preroll = Math.max(0, start - 0.4)
  video.currentTime = preroll
  await waitSeek(video, preroll)
  if (signal?.aborted) {
    cap.close()
    stream.getTracks().forEach((track) => track.stop())
    throw new DOMException('Aborted', 'AbortError')
  }

  let armed = false
  let raf = 0
  let aborted = false

  const tearDown = () => {
    cancelAnimationFrame(raf)
    cap.close()
    stream.getTracks().forEach((track) => track.stop())
    video.pause()
  }

  return new Promise<Blob>((resolve, reject) => {
    const fail = (error: Error) => {
      if (aborted) return
      aborted = true
      tearDown()
      reject(error)
    }
    const onAbort = () => fail(new DOMException('Aborted', 'AbortError'))
    signal?.addEventListener('abort', onAbort, { once: true })

    const loop = () => {
      if (aborted) return
      const t = video.currentTime
      if (!armed && t >= start - 0.02) {
        cap.start()
        armed = true
      }
      if (armed) {
        const span = Math.max(0.05, end - start)
        onLevel?.(Math.min(1, Math.max(0, (t - start) / span)), level)
      }
      if (armed && t >= end) {
        video.pause()
        cap
          .stop()
          .then((data) => {
            signal?.removeEventListener('abort', onAbort)
            tearDown()
            resolve(data)
          })
          .catch(fail)
        return
      }
      raf = requestAnimationFrame(loop)
    }

    void video
      .play()
      .then(() => {
        raf = requestAnimationFrame(loop)
      })
      .catch((error) => {
        fail(error instanceof Error ? error : new Error('Abspielen fehlgeschlagen'))
      })
  })
}
