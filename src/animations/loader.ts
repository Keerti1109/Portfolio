import { MathUtils, Vector3 } from 'three'

// Seconds after a visitor selects Drop me in. Both canvases read this
// clock, including the seat projection, so the trajectory survives resize.
export const entry = {
  bend: 0.24,
  apex: 0.56,
  dissolve: 0.49,
  prizes: 0.69,
  handoff: 1.29,
  impact: 1.46,
  end: 1.98,
  time: 0,
  seat: new Vector3(),
  pixels: 0,
}
export const step = (x: number, from: number, to: number) => MathUtils.smoothstep(x, from, to)
export function landing(t: number) {
  return step(t, entry.bend, entry.apex) * (1 - step(t, entry.apex, entry.impact))
}
