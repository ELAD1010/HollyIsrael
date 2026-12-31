export const STEP = 1 / 60
export function loop(step: (dt: number) => void, render: (dt: number) => void) {
  let time = performance.now(),
    carry = 0,
    frame = 0
  const draw = (now: number) => {
    const dt = Math.min(0.1, Math.max(0, (now - time) / 1000))
    time = now
    carry += dt
    while (carry >= STEP) {
      step(STEP)
      carry -= STEP
    }
    render(dt)
    frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}
