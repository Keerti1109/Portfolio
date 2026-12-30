export type Slot = { x: number; z: number; base: number; yaw: number; roll: number }
export function layout(w: number, h: number) {
  const aspect = w / h
  // Keep the physical scale constant. Narrow glass reveals a smaller part of the same pit.
  const s = 1.2
  const landscape = h <= 500 && aspect >= 1.7
  const height = s / Math.min(landscape ? 0.22 : 0.174, Math.max(0.096, aspect * 0.1055))
  const width = height * aspect
  const compact = aspect < 1.05
  const span = Math.max(width, s * 9.45)
  const offset = (span - width) / 2
  const pitch = compact ? 0.172 : 0.115
  // Horizontal position across the cabinet, depth, support height, yaw, roll.
  const positions = [
    [0.303, 0.73, 0, 0.09, -0.085],
    [0.644, 0.94, 0, -0.136, 0.105],
    [0.529, -0.71, 0.071, -0.34, -0.17],
    [0.892, 0.65, 0, -0.165, -0.123],
    [0.237, -0.73, 0.114, 0.35, 0.194],
    [0.416, 0.045, 0.024, -0.155, -0.12],
    [0.767, 0.17, 0.036, 0.17, 0.125],
    [landscape ? 0.157 : 0.128, 1.72, compact ? 1.3 : 0, 0.035, 0],
  ]
  const slots: Slot[] = positions.map(([x, z, base, yaw, roll]) => ({
    x: (x - 0.5) * span + offset,
    z: z * s,
    base: base * s,
    yaw,
    roll,
  }))
  const center = height * (landscape ? 0.505 : compact ? 0.421 : 0.372)
  const seatedScale = Math.min(
    landscape ? 0.592 : compact ? 0.703 : 0.665,
    Math.max(0.37, ((0.745 - (h <= 600 ? 140 : 334) / h) * height) / s / 2.27),
  )
  return {
    width,
    height,
    span,
    offset,
    s,
    cx: width * 0.456,
    slots,
    compact,
    landscape,
    seatedScale,
    center,
    pitch,
    dist: height * 2.95,
    rest: center + height * (landscape ? 0.15 : compact ? 0.26 : 0.25),
  }
}
export type Layout = ReturnType<typeof layout>
