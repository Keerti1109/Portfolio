import { useEffect } from 'react'
import * as T from 'three'
import { useFrame } from '@react-three/fiber'
import { useRapier, type RapierRigidBody } from '@react-three/rapier'
import { useExperience, read, update, free } from '../store/experienceStore'
import { mechanics as m, timed, type Rig } from '../animations/claw'
import type { Layout } from '../experience/Scene/layout'
import { reduced } from './useResponsive'
import { entry, step } from '../animations/loader'
import { personality } from '../animations/character'
import { fx } from './useAudio'
import { ABOUT, projects } from '../data/projects'

export function usePhysics(l: Layout, r: Rig, bodies: (RapierRigidBody | null)[]) {
  const { rapier } = useRapier()
  const { Dynamic, KinematicPositionBased } = rapier.RigidBodyType
  const { s, rest } = l
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !read().ready ||
        read().panel ||
        read().showProfile ||
        !free(read().phase) ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return
      const index = read().target
      if (e.repeat && e.code === 'Space') return
      if (
        e.code === 'Space' &&
        !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)
      ) {
        e.preventDefault()
        read().grab(index < 0 ? 5 : index)
        return
      }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
      e.preventDefault()
      document.querySelector<HTMLCanvasElement>('.cabinet canvas')?.focus({ preventScroll: true })
      r.pointerAim = false
      r.overPrize = false
      r.pointerTime = performance.now()
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1
      const row = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
      const order = l.slots.map((_, i) => i).sort((a, b) => l.slots[a].x - l.slots[b].x)
      if (index < 0 || row)
        read().aim(index < 0 ? 5 : order[(order.indexOf(index) + step + order.length) % order.length])
      else {
        const parent = l.slots[index]
        const candidates = order.filter((i) => Math.sign(l.slots[i].z - parent.z) === step)
        candidates.sort((a, b) => Math.abs(l.slots[a].x - parent.x) - Math.abs(l.slots[b].x - parent.x))
        read().aim(candidates[0] ?? order[(order.indexOf(index) + step + order.length) % order.length])
      }
    }
    window.addEventListener('keydown', key)
    const unsub = useExperience.subscribe((a, b) => {
      if (a.phase === 'DESCENDING' && b.phase === 'AIMING') r.edge = 0
      if (a.shake !== b.shake && !reduced() && r.shakeAge > 0.82) {
        r.shakeAge = 0
        r.shakePending = true
      }
    })
    return () => {
      window.removeEventListener('keydown', key)
      unsub()
    }
  }, [bodies, l, r, s])
  useFrame((_, delta) => {
    if (!r.initialized) {
      r.initialized = true
      r.y = rest
    }
    const state = read(),
      { phase, target: id } = state,
      body = bodies[id]
    const dt = Math.min(0.08, delta),
      instant = reduced()
    const origin = body?.translation()
    const about = id === ABOUT
    const yaw = body && r.held < 0 ? yawOf(body.rotation()) : r.homeYaw
    const offset = about ? s * m.seatGrip : 0
    const x = origin ? origin.x - offset * Math.cos(yaw) : r.aimX
    const z = origin ? origin.z + offset * Math.sin(yaw) : r.aimZ
    const catchY = (origin?.y ?? 0.5 * s) + s * m.pivot
    const height = rest - (about ? s * 0.72 : 0)
    const alignYaw = yaw + (about ? -Math.PI / 6 : Math.PI / 6) - 0.404

    if (state.entering && !instant && !r.dropped && entry.time >= entry.prizes) {
      r.dropped = true
      bodies.forEach((b, i) => {
        if (!b || i === ABOUT) return
        const p = b.translation()
        p.y += s * (0.82 + ((i * 5) % 7) * 0.235)
        b.setTranslation(p, true)
        b.setLinvel({ x: 0, y: -0.68, z: 0 }, true)
      })
    }
    if (state.entering && !instant && entry.time >= entry.impact && r.seatAge > 2) {
      r.seatAge = 0
      r.swingVelocity += 0.33
      fx('land')
      for (const i of [0, 4]) {
        const near = bodies[i]
        if (near)
          near.applyImpulse({ x: near.mass() * 0.044, y: near.mass() * (i === 0 ? 0.66 : 0.43), z: 0 }, true)
      }
    }
    r.seatAge += dt
    r.shakeAge += dt
    if (r.shakePending && r.shakeAge >= 0.18) {
      r.shakePending = false
      if (!instant && free(phase) && !state.panel) {
        shakePile(bodies, l, state.shake)
        r.swingVelocity += (state.shake % 2 ? 1 : -1) * 1.65
        r.depthVelocity -= 0.57
      }
    }
    const seat = bodies[ABOUT]
    if (seat && r.shakeAge < 1.4 && r.held !== ABOUT) {
      const v = seat.linvel()
      const acceleration = (v.x + 0.034 * v.y - r.previousVelocity) / Math.max(dt, 0.01)
      r.previousVelocity = v.x + 0.034 * v.y
      r.force = T.MathUtils.damp(r.force, T.MathUtils.clamp(acceleration * 0.23, -1, 1), 22, dt)
    } else {
      r.force = 0
      r.previousVelocity = 0
    }
    r.seatDrop = instant ? 0 : -0.045 * Math.sin(r.seatAge * 21) * Math.exp(-r.seatAge * 9)
    if (r.phase !== phase) {
      r.phase = phase
      r.elapsed = 0
      r.start.set(r.x, r.y, r.z)
      r.initialFocus = r.focus
      r.initialGrip = r.grip
      r.initialAngle = r.angle
      r.initialContact = r.contact
      r.initialWeight = r.weight
      r.initialLift = r.lift
      r.initialOffset = r.seatOffset
      if (phase === 'GRABBING') {
        if (body && origin && Math.hypot(x - r.x, z - r.z) < s * 0.23 && Math.abs(catchY - r.y) < s * 0.22) {
          r.held = id
          r.payload = T.MathUtils.clamp(body.mass() / s ** 3, 0.8, 1.8)
          r.home.copy(origin)
          const q = body.rotation()
          r.orientation.set(q.x, q.y, q.z, q.w)
          r.homeYaw = yaw
          r.hold.copy(origin)
          r.rotation.copy(r.orientation)
          body.setBodyType(KinematicPositionBased, true)
          body.collider(0).setEnabled(false)
        } else update({ missed: true })
      }
      if (phase === 'LIFTING' && r.held >= 0 && !instant) nudgeNeighbours(bodies, l, r.held, 0.39)
      if (phase === 'RESETTING') {
        r.edge = 0
        r.release.copy(r.hold)
        r.releaseRotation.copy(r.rotation)
      }
    }
    r.elapsed += dt * (instant ? m.reducedSpeed : 1)
    const duration = timed[phase],
      u = Math.min(1, r.elapsed / (duration?.[0] ?? 1)),
      t = step(u, 0, 1)
    const oldX = r.x,
      oldZ = r.z
    const held = bodies[r.held]
    const travel = personality.seatShift / l.seatedScale
    const { lerp, damp } = T.MathUtils
    if (about && phase === 'DESCENDING') r.seatOffset = travel * step(r.elapsed, 0, m.seatTravel)
    switch (phase) {
      case 'IDLE':
      case 'AIMING': {
        const lock = (!r.pointerAim || r.overPrize) && !!body
        const goalX = phase === 'IDLE' ? 0 : lock ? x : r.aimX
        const goalZ = phase === 'IDLE' ? 0 : lock ? z : r.aimZ
        if (instant) {
          r.x = goalX
          r.z = goalZ
          r.velocity.set(0, 0)
        } else {
          // Bounded substeps keep the servo stable at both 30 and 120 Hz.
          const count = Math.max(1, Math.ceil(dt * 120)),
            h = dt / count
          for (let i = 0; i < count; i++) {
            r.velocity.x +=
              h * (m.follow * m.follow * (goalX - r.x) - 2 * m.damping * m.follow * r.velocity.x)
            r.velocity.y +=
              h * (m.follow * m.follow * (goalZ - r.z) - 2 * m.damping * m.follow * r.velocity.y)
            r.x += r.velocity.x * h
            r.z += r.velocity.y * h
          }
        }
        if (!instant && Math.hypot(r.lastX, r.lastZ) < 2.65 && r.velocity.length() > 2.65) fx('motor')
        r.y = rest
        r.angle = damp(r.angle, lock ? alignYaw : r.x * 0.033, 7, dt)
        break
      }
      case 'DESCENDING': {
        r.velocity.set(0, 0)
        const a = step(r.elapsed, 0, m.align),
          v = step(r.elapsed, m.anticipate, duration![0])
        r.x = lerp(r.start.x, x, a)
        r.z = lerp(r.start.z, z, a)
        r.angle = lerp(r.initialAngle, alignYaw, a)
        r.y = lerp(r.start.y, catchY + s * 0.17, v) + s * 0.064 * Math.sin(Math.PI * step(r.elapsed, 0, 0.31))
        r.grip = m.open * 0.74 * step(u, 0.38, 0.96)
        break
      }
      case 'OPENING':
        r.x = x
        r.z = z
        r.y = lerp(r.start.y, catchY, t)
        r.grip = lerp(r.initialGrip, m.open, t)
        r.angle = alignYaw
        break
      case 'GRABBING':
        if (r.grip > m.open * 0.16 && 1 - t <= 0.16) fx(held ? 'grip' : 'miss')
        r.grip = m.open * (1 - t)
        r.contact = held ? t : 0
        r.weight = held ? step(u, 0.62, 1) : 0
        r.y = r.start.y - s * 0.023 * r.payload * r.weight
        break
      case 'LIFTING': {
        const lift = step(u, 0.032 * r.payload, 1)
        r.lift = lift
        r.y = lerp(r.start.y, height, lift) - r.weight * r.payload * 0.056 * s * Math.sin(Math.PI * t)
        r.angle = r.initialAngle + (held ? 0.096 : 0) * Math.sin(Math.PI * t)
        break
      }
      case 'RETURNING':
        r.x = lerp(r.start.x, -offset, t)
        r.z = lerp(r.start.z, 0.32, t)
        r.angle = lerp(r.initialAngle, (about ? -Math.PI / 6 : Math.PI / 6) - 0.404 + 0.04, t)
        break
      case 'RELEASING':
        // Ease the tension while the pads still support the cube.
        r.grip = 0.014 * t
        r.focus = 0.23 * t
        break
      case 'PROJECT_REVEAL':
        r.focus = 0.23 + 0.77 * t
        break
      case 'RESETTING': {
        r.focus = r.initialFocus * (1 - step(u, 0, 0.58))
        if (held) {
          // Retrace the carry path above the row before lowering the cube.
          const across = step(u, 0, 0.41),
            lower = step(u, 0.31, 0.72),
            away = step(u, 0.78, 1)
          const homeX = r.home.x - offset * Math.cos(r.homeYaw)
          const homeZ = r.home.z + offset * Math.sin(r.homeYaw)
          r.x = lerp(r.start.x, homeX, across) * (1 - away)
          r.z = lerp(r.start.z, homeZ, across) * (1 - away)
          r.y = lerp(lerp(r.start.y, r.home.y + s * m.pivot, lower), rest, step(u, 0.75, 1))
          r.angle = lerp(r.initialAngle, alignYaw, across) * (1 - away)
          r.contact = r.initialContact * (1 - step(u, 0.71, 0.82))
          r.weight = r.initialWeight * (1 - lower)
          const previousLift = r.lift
          r.lift = r.initialLift * (1 - lower)
          if (!instant && previousLift > 0.055 && r.lift <= 0.055) nudgeNeighbours(bodies, l, r.held, 0.52)
          r.grip = lerp(r.initialGrip, m.open, step(u, 0.7, 0.81)) * (1 - away)
          r.seatOffset = r.initialOffset * (1 - step(u, 0.85, 1))
          r.hold.set(
            lerp(r.release.x, r.home.x, across),
            lerp(r.release.y, r.home.y, lower),
            lerp(r.release.z, r.home.z, across),
          )
          r.rotation.slerpQuaternions(r.releaseRotation, r.orientation, step(u, 0, 0.66))
        } else {
          r.x = r.start.x * (1 - t)
          r.z = r.start.z * (1 - t)
          r.y = lerp(r.start.y, rest, step(u, 0, 0.76))
          r.grip = r.initialGrip * (1 - t)
          r.angle = r.initialAngle * (1 - t)
          r.seatOffset = r.initialOffset * (1 - step(u, 0.36, 1))
          r.lift = r.initialLift * (1 - t)
        }
        break
      }
    }
    suspend(r, (r.x - oldX) / Math.max(0.001, dt), (r.z - oldZ) / Math.max(0.001, dt), dt, instant)
    if (held) {
      if (phase !== 'RESETTING' && phase !== 'GRABBING') {
        const yaw = r.angle + 0.404 - (about ? -Math.PI / 6 : Math.PI / 6)
        r.hold.set(
          r.x + offset * Math.cos(yaw) + r.swing * s * 0.56,
          r.y - s * m.pivot,
          r.z - offset * Math.sin(yaw) - r.depthSwing * s * 0.56,
        )
        r.spin.set(r.depthSwing - 0.033 * r.lift, yaw, r.swing, 'YXZ')
        r.rotation.setFromEuler(r.spin).slerp(r.orientation, 1 - step(r.lift, 0, 0.54))
      }
      held.setNextKinematicTranslation(r.hold)
      held.setNextKinematicRotation(r.rotation)
    }
    if (!duration || u < 1) return
    if (phase === 'LIFTING' && !held) update({ phase: 'RESETTING' })
    else if (phase === 'RESETTING') {
      if (held) {
        held.setTranslation(r.home, true)
        held.setRotation(r.orientation, true)
        held.setBodyType(Dynamic, true)
        held.collider(0).setEnabled(true)
        held.setLinvel(zero, true)
        held.setAngvel(zero, true)
      }
      r.held = -1
      r.pointerAim = r.overPrize = r.hover = false
      r.aimX = r.aimZ = r.contact = r.weight = r.lift = r.seatOffset = 0
      update({
        phase: 'IDLE',
        target: -1,
        picking: false,
        missed: false,
        complete: state.collected.length === projects.length,
      })
    } else if (phase === 'PROJECT_REVEAL') {
      if (held) state.direct(r.held, r.cover)
      else update({ phase: 'RESETTING' })
    } else update({ phase: duration[1] })
  }, -3)
}

function nudgeNeighbours(bodies: (RapierRigidBody | null)[], l: Layout, index: number, power: number) {
  const centre = l.slots[index]
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]
    if (!b || i === index || i === ABOUT) continue
    const c = l.slots[i],
      d = Math.hypot(c.x - centre.x, c.z - centre.z) / l.s
    if (d > 1.88) continue
    const mass = b.mass()
    b.applyImpulse({ x: 0.032 * mass * Math.sign(c.x - centre.x), y: (mass * power) / d, z: 0 }, true)
    b.applyTorqueImpulse({ x: 0, y: 0, z: 0.022 * Math.sign(c.x - centre.x) }, true)
  }
}

function shakePile(bodies: (RapierRigidBody | null)[], l: Layout, count: number) {
  bodies.forEach((body, i) => {
    if (!body) return
    const p = body.translation(),
      slot = l.slots[i],
      mass = body.mass()
    body.applyImpulse(
      {
        x: mass * (0.125 * Math.sin(i * 3 + count) + (slot.x - p.x) * 1.3),
        y: mass * (i === ABOUT ? 1.72 : 2.86 + 0.38 * Math.cos(i * 7 + count)),
        z: mass * (0.059 * Math.cos(i + count) + (slot.z - p.z) * 1.2),
      },
      true,
    )
    body.applyTorqueImpulse(
      {
        x: 0.033 * Math.sin(i),
        y: 0.14 * (slot.yaw - yawOf(body.rotation())) + 0.036 * Math.sin(i + count),
        z: 0.07 * Math.cos(i + count),
      },
      true,
    )
  })
}

const zero = { x: 0, y: 0, z: 0 }
function yawOf(q: T.QuaternionLike) {
  return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x))
}

function suspend(r: Rig, vx: number, vz: number, dt: number, instant: boolean) {
  const limit = m.maxSwing * (1 - 0.55 * r.weight)
  const impulse = instant ? 0 : 0.048
  r.swingVelocity -= T.MathUtils.clamp(vx - r.lastX, -14, 14) * impulse
  r.depthVelocity += T.MathUtils.clamp(vz - r.lastZ, -12, 12) * impulse
  r.lastX = vx
  r.lastZ = vz
  const count = Math.max(1, Math.ceil(dt * 120)),
    h = dt / count
  const spring = m.suspension / Math.sqrt(1 + 0.42 * r.weight * r.payload)
  const k = spring ** 2,
    d = 2 * m.friction * spring
  for (let i = 0; i < count; i++) {
    r.swingVelocity -= h * (k * r.swing + d * r.swingVelocity)
    r.depthVelocity -= h * (k * r.depthSwing + d * r.depthVelocity)
    r.swing = T.MathUtils.clamp(r.swing + h * r.swingVelocity, -limit, limit)
    r.depthSwing = T.MathUtils.clamp(r.depthSwing + h * r.depthVelocity, -limit, limit)
  }
  if (instant || r.phase === 'GRABBING') r.swing = r.depthSwing = r.swingVelocity = r.depthVelocity = 0
}
