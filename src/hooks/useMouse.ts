import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Vector3, Vector2, Raycaster, MathUtils } from 'three'
import { useRapier, type RapierRigidBody } from '@react-three/rapier'
import { free, read, update } from '../store/experienceStore'
import type { Layout } from '../experience/Scene/layout'
import type { Rig } from '../animations/claw'
import { ABOUT } from '../data/projects'
export function useMouse(layout: Layout, rig: Rig, bodies: (RapierRigidBody | null)[]) {
  const { gl, camera } = useThree()
  const { world, rapier } = useRapier()
  const track = useRef<(() => void) | null>(null)
  useFrame(() => track.current?.(), -1.5)
  useEffect(() => {
    const node = gl.domElement,
      start = { x: 0, y: 0, drag: false, id: -1 }
    let last: PointerEvent | undefined
    let lastPan = 0
    const cast = new Raycaster(),
      ndc = new Vector2(),
      p = new Vector3()
    const cabinet = node.closest<HTMLElement>('.cabinet')
    track.current = () => {
      // The camera can move under a stationary finger at the edges of the glass.
      if (last && rig.edge && Math.abs(rig.pan - lastPan) > 0.005) hit(last)
    }
    function hit(e: PointerEvent) {
      if (!free(read().phase) || read().panel || !read().ready) return
      const { width, height, left, top } = node.getBoundingClientRect()
      const x = (e.clientX - left) / width,
        y = (e.clientY - top) / height
      lastPan = rig.pan
      rig.pointer.set(x * 2 - 1, 1 - y * 2)
      if (layout.compact && e.pointerType !== 'mouse') cabinet?.toggleAttribute('data-under-label', x > 0.605)
      rig.pointerTime = performance.now()
      const s = layout.s
      const dx = (rig.pointer.x - rig.headScreen.x) * layout.width * 0.5
      const dy = (rig.pointer.y - rig.headScreen.y) * layout.height * 0.5
      rig.hover =
        Math.abs(dx) < 0.52 * s * layout.seatedScale &&
        dy < 0.48 * s * layout.seatedScale &&
        dy > -1.95 * s * layout.seatedScale
      // Resolve the first physical face along the pointer ray. The larger
      // projected target below forgives taps just outside a cube.
      cast.setFromCamera(ndc.set(x * 2 - 1, 1 - y * 2), camera)
      const ray = new rapier.Ray(cast.ray.origin, cast.ray.direction)
      const intersection = world.castRay(ray, 150, true, rapier.QueryFilterFlags.ONLY_DYNAMIC)
      const handle = intersection?.collider.parent()?.handle
      let best = y > 0.965 ? 0.57 : 1.04,
        found = handle == null ? -1 : bodies.findIndex((b) => b?.handle === handle)
      if (found === -1)
        bodies.forEach((b, i) => {
          if (!b) return
          const v = b.translation()
          p.set(v.x, v.y, v.z).project(camera)
          const dx = ((x - 0.5 - 0.5 * p.x) * layout.width) / s
          const dy = ((y - 0.5 + 0.5 * p.y) * layout.height) / s
          const distance = Math.hypot(dx, dy + (i === ABOUT ? Math.min(1.83, Math.max(0, -dy)) : 0))
          if (distance < best) {
            found = i
            best = distance
          }
        })
      if (rig.hover) found = ABOUT
      rig.overPrize = found >= 0
      cabinet?.toggleAttribute('data-prize', rig.overPrize && !rig.hover && found !== ABOUT)
      if (cabinet && rig.overPrize && e.pointerType === 'mouse') {
        const tag = cabinet.parentElement!.style
        tag.setProperty('--tag-x', MathUtils.clamp(x * width, 130, width - 130) + 'px')
        tag.setProperty('--tag-y', Math.max(48, y * height - 24) + 'px')
      }
      if (found < 0 && y < (layout.compact ? 0.83 : 0.64)) {
        // Moving above the prizes aims down the same column.
        bodies.forEach((b, i) => {
          if (!b) return
          const v = b.translation(),
            dist = Math.abs(v.x - rig.pan - (x - 0.5) * layout.width) / s
          if (dist < (layout.compact ? 0.62 : 0.51) && dist < best) {
            best = dist
            found = i
          }
        })
      }
      rig.pointerAim = true
      rig.aimX = rig.pan + MathUtils.clamp((x - 0.5) * layout.width, -layout.cx, layout.cx)
      rig.aimZ = MathUtils.clamp((y - 0.72) * layout.height * 1.33, -1.48, 1.48)
      if (read().target !== found || read().phase !== 'AIMING') read().aim(found)

      return found
    }
    const down = (e: PointerEvent) => {
      if (!e.isPrimary) {
        cancel()
        return
      }
      if (e.button) return
      if (!free(read().phase) || read().panel || !read().ready) return
      start.id = e.pointerId
      start.x = e.clientX
      start.y = e.clientY
      start.drag = false
      node.setPointerCapture(e.pointerId)
      hit(e)
    }
    const move = (e: PointerEvent) => {
      if (!e.isPrimary || (start.id !== e.pointerId && e.pointerType !== 'mouse')) return
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) start.drag = true
      hit(e)
      if (start.id === e.pointerId && start.drag && layout.compact) {
        last = e
        const x = rig.pointer.x
        rig.edge = Math.sign(x) * MathUtils.smoothstep(Math.abs(x), 0.74, 0.98)
      }
    }
    function release() {
      const id = start.id
      start.id = -1
      last = undefined
      rig.edge = 0
      if (id >= 0 && node.hasPointerCapture(id)) node.releasePointerCapture(id)
    }
    function cancel(e?: Event) {
      if (start.id < 0 || (e instanceof PointerEvent && e.pointerId !== start.id)) return
      release()
      rig.hover = rig.pointerAim = rig.overPrize = false
      cabinet?.removeAttribute('data-prize')
      if (free(read().phase) && !read().panel) update({ phase: 'IDLE', target: -1 })
    }
    const up = (e: PointerEvent) => {
      if (e.button || !e.isPrimary || start.id !== e.pointerId) return
      if (!node.hasPointerCapture(e.pointerId)) return cancel(e)
      const idx = hit(e)
      release()
      const moved = Math.hypot(e.clientX - start.x, e.clientY - start.y)
      if (!start.drag && moved <= 10 && idx !== undefined) read().grab(idx)
    }
    const leave = (e: PointerEvent) => {
      rig.hover = false
      cabinet?.removeAttribute('data-prize')
      if (
        e.pointerType === 'mouse' &&
        !node.hasPointerCapture(e.pointerId) &&
        rig.pointerAim &&
        free(read().phase)
      ) {
        rig.pointerTime = 0
        rig.overPrize = false
        if (read().phase === 'AIMING') read().aim(-1)
      }
    }
    window.addEventListener('blur', cancel)
    node.addEventListener('pointercancel', cancel)
    node.addEventListener('lostpointercapture', cancel)
    node.addEventListener('pointerleave', leave)
    node.addEventListener('pointermove', move)
    node.addEventListener('pointerdown', down)
    node.addEventListener('pointerup', up)
    return () => {
      track.current = null
      window.removeEventListener('blur', cancel)
      node.removeEventListener('pointercancel', cancel)
      node.removeEventListener('lostpointercapture', cancel)
      release()
      cabinet?.removeAttribute('data-under-label')
      cabinet?.removeAttribute('data-prize')
      node.removeEventListener('pointerleave', leave)
      node.removeEventListener('pointermove', move)
      node.removeEventListener('pointerdown', down)
      node.removeEventListener('pointerup', up)
    }
  }, [layout, bodies, rig, gl, camera, rapier, world])
}
