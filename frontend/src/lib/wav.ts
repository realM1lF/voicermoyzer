export function encodeWav(channel: Float32Array, sampleRate: number): Blob {
  const samples = new Int16Array(channel.length)
  for (let i = 0; i < channel.length; i += 1) {
    const x = Math.max(-1, Math.min(1, channel[i] ?? 0))
    samples[i] = x < 0 ? Math.round(x * 0x8000) : Math.round(x * 0x7fff)
  }
  const bytes = samples.byteLength
  const buf = new ArrayBuffer(44 + bytes)
  const view = new DataView(buf)
  const ascii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i))
  }
  ascii(0, 'RIFF')
  view.setUint32(4, 36 + bytes, true)
  ascii(8, 'WAVE')
  ascii(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, bytes, true)
  new Uint8Array(buf, 44).set(new Uint8Array(samples.buffer))
  return new Blob([buf], { type: 'audio/wav' })
}
