let ctx: AudioContext | null = null

function audioCtx(): AudioContext {
  if (!ctx) ctx = new AudioContext()
  return ctx
}

export function peaksFromChannel(channel: Float32Array, bins: number): number[] {
  const count = Math.max(8, bins)
  const size = Math.max(1, Math.floor(channel.length / count))
  const out: number[] = []
  for (let i = 0; i < count; i += 1) {
    const start = i * size
    const end = Math.min(channel.length, start + size)
    let peak = 0
    for (let s = start; s < end; s += 1) {
      const abs = Math.abs(channel[s] ?? 0)
      if (abs > peak) peak = abs
    }
    out.push(peak)
  }
  return out
}

export function peaksFromBuffer(buffer: AudioBuffer, startSec: number, endSec: number, bins = 160): number[] {
  const rate = buffer.sampleRate
  const channel = buffer.getChannelData(0)
  const from = Math.max(0, Math.floor(startSec * rate))
  const to = Math.min(channel.length, Math.floor(endSec * rate))
  return peaksFromChannel(channel.subarray(from, Math.max(from + 1, to)), bins)
}

export async function decodeAudio(url: string): Promise<AudioBuffer> {
  const ac = audioCtx()
  if (ac.state === 'suspended') await ac.resume()
  const res = await fetch(url)
  const raw = await res.arrayBuffer()
  return ac.decodeAudioData(raw.slice(0))
}

export async function peaksFromBlob(blob: Blob, bins = 160): Promise<number[]> {
  const raw = await blob.arrayBuffer()
  const buffer = await audioCtx().decodeAudioData(raw.slice(0))
  return peaksFromChannel(buffer.getChannelData(0), bins)
}

export function rms(samples: Float32Array): number {
  let sum = 0
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] ?? 0
    sum += v * v
  }
  return Math.sqrt(sum / Math.max(1, samples.length))
}
