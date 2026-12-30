import type { Layout } from '../experience/Scene/layout'
export const fov = (l: Layout) => (Math.atan(l.height / (2 * l.dist)) * 360) / Math.PI
export const framing = {
  parallax: 0.034,
  descent: 0.083,
  lift: 0.094,
  push: 0.025,
  reveal: 0.235,
  shake: 0.052,
  decay: 5.2,
  follow: 9,
  panSpeed: 3.5,
  landing: 0.066,
  grip: 0.008,
}
