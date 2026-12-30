import * as T from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'
import type { Layout } from '../Scene/layout'
import { mechanics, type Rig } from '../../animations/claw'
import { fov, framing as f } from '../../animations/camera'
import { reduced } from '../../hooks/useResponsive'
import { ABOUT } from '../../data/projects'
import { read, free } from '../../store/experienceStore'

export function Camera({ layout: l, rig }: { layout: Layout; rig: Rig }) {
  const camera = useThree((s) => s.camera) as T.PerspectiveCamera
  const offset = useMemo(() => new T.Vector3(), [])
  const point = useMemo(() => new T.Vector3(), [])
  useLayoutEffect(() => {
    camera.fov = fov(l)
    camera.updateProjectionMatrix()
  }, [camera, l])
  useFrame((_, delta) => {
    const { clamp, lerp, damp } = T.MathUtils
    const dt = Math.min(delta, 0.08)
    const instant = reduced(),
      k = instant ? 0 : rig.focus
    const about = read().target === ABOUT
    const aiming = rig.phase === 'AIMING' && rig.pointerAim
    const down = clamp((l.rest - rig.y) / (l.height * 0.4), 0, 1)
    const shake = Math.max(0, rig.shakeAge - 0.18)
    const bob = instant ? 0 : f.shake * Math.exp(-shake * f.decay)
    const impact = f.landing * Math.exp(-rig.seatAge * 7) * Math.sin(18 * rig.seatAge)
    const lift = rig.lift * rig.weight
    const followY = f.lift * lift - f.descent * down * (1 - lift) - impact
    const mouse = instant || !aiming ? 0 : f.parallax
    offset.x = damp(offset.x, mouse * rig.pointer.x, 6, dt)
    offset.y = damp(offset.y, mouse * rig.pointer.y + followY, 8, dt)
    offset.z = damp(offset.z, f.push * lift + f.grip * rig.contact * (1 - lift), 7, dt)
    if (instant) offset.setScalar(0)
    const d = l.dist * (1 - f.reveal * k - offset.z)
    const y = lerp(l.center + offset.y, l.rest - mechanics.pivot * l.s, k)
    // Portrait still follows remote targets. Leave room for the wide seat's
    // outside jaw and let it clear the ticket before the return journey.
    const margin = Math.min(l.s * (about && !free(rig.phase) ? 1.45 : 1.05), l.width * 0.36)
    const edge = l.width / 2 - margin
    const room = about && !free(rig.phase) && !instant ? l.s * 0.64 : 0
    const pan = clamp(clamp(rig.pan, rig.x - edge, rig.x + edge), -room, 2 * l.offset)
    const destination = rig.phase === 'IDLE' || (rig.phase === 'RESETTING' && rig.lift < 0.1) ? 0 : pan
    rig.pan =
      aiming && rig.edge
        ? clamp(rig.pan + rig.edge * l.s * dt * f.panSpeed, 0, 2 * l.offset)
        : instant
          ? destination
          : damp(rig.pan, destination, f.follow, dt)
    camera.position.set(
      lerp(rig.pan + offset.x, rig.held < 0 ? rig.x : rig.hold.x, k) + bob * Math.sin(31 * shake),
      y + Math.sin(l.pitch) * d + bob * 0.7 * Math.sin(38 * shake),
      Math.cos(l.pitch) * d + rig.z * k,
    )
    camera.rotation.set(-l.pitch, 0, 0)
    camera.updateMatrixWorld()
    // Save the face bounds immediately before the canvas freezes behind the dialog.
    if (rig.phase === 'PROJECT_REVEAL' && rig.held >= 0 && !instant && rig.focus > 0.9) {
      point.copy(rig.hold).project(camera)
      const x = 50 * (1 + point.x),
        y = 50 * (1 - point.y)
      point.copy(rig.hold)
      point.y += 0.5 * l.s
      point.project(camera)
      const h = y - 50 * (1 - point.y),
        w = ((h * l.height) / l.width) * (about ? 1.87 : 1)
      rig.cover = `inset(${y - h}% ${100 - x - w}% ${100 - y - h}% ${x - w}% round 12px)`
    }
  }, -2)
  return null
}
