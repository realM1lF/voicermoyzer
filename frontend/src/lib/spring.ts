export type SpringHandle = {
  stop: () => void
}

export function springTo(
  from: number,
  to: number,
  onUpdate: (value: number) => void,
  opts?: {
    velocity?: number
    response?: number
    damping?: number
    onSettle?: () => void
  },
): SpringHandle {
  const response = opts?.response ?? 0.35
  const zeta = opts?.damping ?? 1
  const omega = (2 * Math.PI) / response
  let x = from - to
  let v = opts?.velocity ?? 0
  let last = performance.now()
  let raf = 0
  let stopped = false

  const tick = (now: number) => {
    if (stopped) return
    const dt = Math.min(0.032, (now - last) / 1000)
    last = now
    const accel = -omega * omega * x - 2 * zeta * omega * v
    v += accel * dt
    x += v * dt
    onUpdate(to + x)
    if (Math.abs(x) < 0.0008 && Math.abs(v) < 0.02) {
      onUpdate(to)
      opts?.onSettle?.()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return {
    stop() {
      stopped = true
      cancelAnimationFrame(raf)
    },
  }
}
