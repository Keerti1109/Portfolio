import { MathUtils } from 'three'
import type { Rig } from './claw'
import { step } from './loader'

export const pitMotion = {
  stiffness: 105,
  drag: 13.5,
  bounce: 0.32,
  gravity: 14,
  lateral: 0.105,
  rebound: 1.7,
  shakeDelay: 0.18,
  push: 0.14,
  contactSpeed: 0.76,
}
const cfg = pitMotion
interface Ball {
  x: number
  y: number
  z: number
  radius: number
  phase: number
  prize: number
  reach: number
  contact: number
}
interface Pair {
  a: number
  b: number
  gap: number
}

// Springs model the unrendered bed supporting each sphere. The contact list
// only includes neighbours within their maximum excursion. Preserve the
// original decorative packing wherever two rest silhouettes already overlap.
export function createBed(balls: Ball[], s: number) {
  const n = balls.length,
    edges: Pair[] = []
  const motion = balls.map(() => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }))
  for (let i = 0; i < n; i++) {
    const a = balls[i]
    for (let j = 0; j < i; j++) {
      const b = balls[j],
        d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
      if (d < a.radius + b.radius + 0.26 * s)
        edges.push({ a: i, b: j, gap: Math.min(d, a.radius + b.radius) })
    }
  }
  let running = 0,
    impact = 0,
    prevLift = 0,
    shake = false
  const bed = {
    motion,
    impact: 0,
    advance(r: Rig, delta: number, instant: boolean) {
      const shaking = r.shakeAge >= cfg.shakeDelay && r.shakeAge < cfg.shakeDelay + 0.14
      const release = prevLift > 0.19 && r.lift <= 0.19 && r.held >= 0
      const lift = prevLift < 0.16 && r.lift >= 0.16 && r.held >= 0
      prevLift = r.lift
      const approaching =
        (r.phase === 'DESCENDING' || r.phase === 'OPENING' || r.phase === 'GRABBING') && r.y < 2.54 * s
      if (instant) {
        if (!running) return false
        for (const m of motion) m.x = m.y = m.z = m.vx = m.vy = m.vz = 0
        running = 0
        return true
      }
      const kick = shaking && !shake
      shake = shaking
      if (approaching || kick || lift || release) running = 1.36
      if (!running) return false
      const dt = Math.min(delta, 0.06)
      running = Math.max(0, running - dt)
      const count = Math.max(1, Math.ceil(dt * 90)),
        h = dt / count
      impact = 0
      for (let k = 0; k < count; k++) {
        for (let i = 0; i < n; i++) {
          const b = balls[i],
            v = motion[i]
          if (!k && kick) {
            v.vx += b.phase * 1.55
            v.vz += Math.cos(i) * 0.94
            v.vy += cfg.rebound * (0.78 + 0.5 * Math.abs(b.phase))
          }
          if (!k && b.prize === r.held && (lift || release)) {
            v.vy += (release ? 1.05 : 0.65) * b.reach
            v.vx += b.phase * b.reach * (release ? 0.62 : 0.34)
          }
          const dx = b.x - r.x,
            dz = b.z - r.z,
            d = Math.sqrt(dx * dx + dz * dz)
          const press = approaching
            ? (1 - step(d, 0.61 * s, 1.35 * s)) * (1 - step(r.y - b.y, 1.2 * s, 2 * s))
            : 0
          const push = (cfg.push * press) / Math.max(0.18, d)
          v.vx += h * (cfg.stiffness * (dx * push - v.x) - cfg.drag * v.vx)
          v.vz += h * (cfg.stiffness * (dz * push - v.z) - cfg.drag * v.vz)
          v.x += h * v.vx
          v.z += h * v.vz
          if (v.vy || v.y) {
            v.vy -= h * cfg.gravity
            v.y += h * v.vy
            if (v.y < 0) {
              impact = Math.max(impact, -v.vy)
              v.y = 0
              v.vy = v.vy < -0.52 ? -cfg.bounce * v.vy : 0
            }
          }
        }
        for (const link of edges) {
          const a = balls[link.a],
            b = balls[link.b],
            u = motion[link.a],
            v = motion[link.b]
          const x = a.x + u.x - b.x - v.x,
            y = a.y + u.y - b.y - v.y,
            z = a.z + u.z - b.z - v.z
          const len = x * x + y * y + z * z
          if (len >= link.gap * link.gap || len < 0.00001) continue
          const d = Math.sqrt(len)
          const speed = ((u.vx - v.vx) * x + (u.vy - v.vy) * y + (u.vz - v.vz) * z) / d
          const f = (h * Math.max(0, 155 * (link.gap - d) - 4 * speed)) / d
          u.vx += f * x
          u.vz += f * z
          v.vx -= f * x
          v.vz -= f * z
          if (u.y > 0) u.vy += f * y
          if (v.y > 0) v.vy -= f * y
        }
      }
      bed.impact = impact
      for (const v of motion) {
        v.x = MathUtils.clamp(v.x, -s * cfg.lateral, s * cfg.lateral)
        v.z = MathUtils.clamp(v.z, -s * cfg.lateral, s * cfg.lateral)
        if (!running) v.x = v.y = v.z = v.vx = v.vy = v.vz = 0
      }
      return true
    },
  }
  return bed
}
