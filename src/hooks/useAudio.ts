import { Howl, Howler } from 'howler'
import { useEffect } from 'react'
import { read, useExperience, type Phase } from '../store/experienceStore'

// Volume and minimum time between cues in milliseconds. Reuse a single
// voice per effect. Shared gates keep a pile of collisions to one impact.
const mix = {
  motor: [0.165, 690],
  squeak: [0.115, 1400],
  tick: [0.235, 430],
  prize: [0.31, 2300],
  shake: [0.35, 970],
  move: [0.24, 380],
  ratchet: [0.31, 280],
  cable: [0.29, 650],
  bump: [0.24, 240],
  catch: [0.35, 320],
  miss: [0.31, 360],
  hover: [0.16, 125],
  reveal: [0.29, 540],
  slide: [0.26, 260],
  land: [0.38, 350],
  grip: [0.37, 130],
  press: [0.19, 110],
  pop: [0.23, 290],
} as const
type Sound = keyof typeof mix
const sounds = new Map<Sound, Howl>()
const last = new Map<Sound, number>()
let activated = false,
  impactTime = -1000
const cues: Partial<Record<Phase, Sound>> = {
  DESCENDING: 'cable',
  OPENING: 'ratchet',
  RETURNING: 'move',
  RELEASING: 'ratchet',
  PROJECT_REVEAL: 'reveal',
  RESETTING: 'slide',
}
export function fx(name: Sound) {
  if (!activated || !read().sound || document.hidden) return
  const now = performance.now()
  if (now - (last.get(name) ?? -1000) < mix[name][1]) return
  if (name === 'bump' || name === 'pop' || name === 'squeak' || name === 'land') {
    if (now - impactTime < 145 && name !== 'land') return
    impactTime = now
  }
  let voice = sounds.get(name)
  if (voice?.playing()) return
  if (!voice) {
    voice = new Howl({ src: [import.meta.env.BASE_URL + 'sounds/' + name + '.wav'], volume: mix[name][0] })
    sounds.set(name, voice)
  }
  last.set(name, now)
  voice.play()
}

export function useAudio() {
  useEffect(() => {
    function unlock() {
      activated = true
      if (read().sound && Howler.ctx?.state === 'suspended') void Howler.ctx.resume().catch(() => {})
    }
    let pending = false
    const unsubscribe = useExperience.subscribe((s, prev) => {
      if (!s.sound) {
        pending = false
        if (prev.sound) sounds.forEach((h) => h.stop())
        return
      }
      if (!prev.sound) {
        unlock()
        fx('press')
      }
      if (s.collected.length !== prev.collected.length) pending = true
      if (s.phase === 'IDLE' && pending) {
        fx(s.complete && !prev.complete ? 'prize' : 'tick')
        pending = false
      }
      if (s.shake !== prev.shake) fx('shake')
      if (s.phase !== prev.phase) {
        const cue = cues[s.phase]
        if (cue) fx(cue)
        if (s.phase === 'LIFTING') fx(s.missed ? 'cable' : 'catch')
      }
      if (s.panel !== prev.panel || s.selected !== prev.selected) fx('slide')
      if (s.target !== prev.target && s.phase === 'AIMING' && s.target >= 0) fx('press')
    })
    function hover(e: PointerEvent) {
      const button = (e.target as Element).closest('button,a')
      if (
        e.pointerType === 'mouse' &&
        button &&
        !(e.relatedTarget instanceof Node && button.contains(e.relatedTarget))
      )
        fx('hover')
    }
    function press(e: MouseEvent) {
      if ((e.target as Element).closest('button:not(:disabled),a')) fx('press')
    }
    document.addEventListener('pointerover', hover)
    document.addEventListener('pointerdown', unlock, true)
    document.addEventListener('keydown', unlock, true)
    document.addEventListener('click', press, true)
    return () => {
      unsubscribe()
      document.removeEventListener('pointerover', hover)
      document.removeEventListener('pointerdown', unlock, true)
      document.removeEventListener('keydown', unlock, true)
      document.removeEventListener('click', press, true)
      sounds.forEach((h) => h.unload())
      sounds.clear()
      last.clear()
      impactTime = -1000
      activated = false
    }
  }, [])
}
