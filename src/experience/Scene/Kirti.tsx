import { useEffect, useMemo } from 'react'
import { Vector3, type Group } from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { reduced } from '../../hooks/useResponsive'
import type { Rig } from '../../animations/claw'
import { performanceController } from '../../animations/character'
import { entry, step } from '../../animations/loader'
import { read } from '../../store/experienceStore'
import { createSpeech } from '../../animations/speech'
import { articulate } from './rigging'

export function Kirti({
  model,
  seated = false,
  rig,
  preview = false,
}: {
  model: Group
  seated?: boolean
  rig?: Rig
  preview?: boolean
}) {
  const character = useMemo(() => articulate(model, seated), [model, seated])
  const animate = useMemo(() => performanceController(character, rig, preview), [character, rig, preview])
  const gl = useThree((state) => state.gl)
  const speak = useMemo(
    () => (rig ? createSpeech(rig, gl.domElement.closest<HTMLElement>('.cabinet')!) : null),
    [gl, rig],
  )
  const point = useMemo(() => new Vector3(), [])
  useEffect(() => () => character.dispose(), [character])
  useFrame(({ camera, pointer, size }, delta) => {
    const { doll, head } = character
    const state = read()
    const instant = reduced()
    if (rig) {
      // Compute the loader's destination from the live seat in camera space.
      // No separate phone path or hard-coded screen coordinates.
      const mount = doll.parent!
      if (!state.ready) {
        mount.localToWorld(point.set(0, 1.744, 0))
        entry.seat.copy(point).project(camera)
        entry.pixels =
          (mount.localToWorld(point.set(0, 2.744, 0)).project(camera).y - entry.seat.y) * size.height * 0.5
      }
      doll.visible = !state.entering || instant || (state.entering && entry.time >= entry.handoff)
      head.getWorldPosition(rig.headWorld)
      rig.headY = rig.headWorld.y
      rig.headScreen.copy(rig.headWorld).project(camera)
      rig.seatX = mount.getWorldPosition(point).x
      rig.seatZ = point.z
    }
    animate(Math.min(delta, 0.08), pointer.x, pointer.y, instant)
    speak?.(Math.min(delta, 0.08), size.width, size.height, instant)
    if (rig && state.entering && !instant) {
      doll.position.y += 0.52 * (1 - step(entry.time, entry.handoff, entry.impact))
    }
  })
  return <primitive object={character.doll} dispose={null} />
}
