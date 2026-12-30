import type { Rig } from './claw'
import { ABOUT } from '../data/projects'
import { free, read } from '../store/experienceStore'

const lines = {
  hello: 'Hi, I’m Kirti!',
  idle: 'Pick a cube!',
  near: 'Mind my hair!',
  seat: 'My ride’s here!',
  win: 'Got one!',
  shake: 'That tickled!',
  contact: 'Say hello!',
  complete: 'All eight! ✳',
}
type Cue = keyof typeof lines
const intervals = { pause: 3.4, repeat: 19, idle: 23, linger: 1.52 }

// One overlay per cabinet. Follow the projected head only while text is visible.
export function createSpeech(rig: Rig, shell: HTMLElement) {
  const label = shell.querySelector<HTMLElement>('[data-speech]')!
  const last: Partial<Record<Cue, number>> = {}
  let previous = read(),
    time = 0,
    quiet = 0,
    hideAt = 0,
    next = 0
  let active: Cue | undefined
  let width = 0
  const show = (cue: Cue, seconds = intervals.linger) => {
    if (cue !== 'complete' && (time < next || time - (last[cue] ?? -99) < intervals.repeat)) return
    label.textContent = lines[cue]
    label.dataset.speech = cue
    active = cue
    last[cue] = time
    next = time + intervals.pause
    hideAt = time + seconds
    width = label.offsetWidth
  }
  return (dt: number, w: number, h: number, instant: boolean) => {
    const s = read()
    if (!active && label.dataset.speech) label.dataset.speech = ''
    if (shell.dataset.character !== rig.character) shell.dataset.character = rig.character
    time += dt
    const changed = s.phase !== previous.phase
    const moving = rig.pointerTime > 0 && performance.now() - rig.pointerTime < 800
    quiet =
      free(s.phase) && !s.panel && !s.showProfile && !moving && s.ready && s.shake === previous.shake
        ? quiet + dt
        : 0
    const blocked =
      !s.ready ||
      s.showProfile ||
      s.panel === 'index' ||
      s.panel === 'detail' ||
      s.phase === 'RESETTING' ||
      s.phase === 'PROJECT_REVEAL'
    if (
      active &&
      (time >= hideAt ||
        blocked ||
        (s.panel === 'contact' && active !== 'contact') ||
        (s.phase === 'DESCENDING' && active !== 'seat') ||
        (instant && active !== 'complete'))
    ) {
      active = undefined
      label.dataset.speech = ''
    }
    if (!blocked) {
      if (s.complete && !previous.complete) show('complete', 2.25)
      else if (!instant) {
        if (s.ready && !previous.ready) show('hello', 1.25)
        else if (s.panel === 'contact' && previous.panel !== 'contact') show('contact', 0.9)
        else if (s.shake !== previous.shake) show('shake', 1.2)
        else if (changed && s.phase === 'DESCENDING' && s.target === ABOUT) show('seat', 0.94)
        else if (changed && s.phase === 'LIFTING' && rig.held >= 0 && rig.held !== ABOUT) show('win', 1.1)
        else if (
          free(s.phase) &&
          !s.panel &&
          !rig.hover &&
          rig.overPrize &&
          s.target === ABOUT &&
          Math.abs(rig.x - rig.seatX) < 0.75
        )
          show('near', 1.16)
        else if (quiet > intervals.idle && !last.idle) show('idle', 2.25)
      }
    }
    previous = s
    if (!active) return
    const x = (1 + rig.headScreen.x) * w * 0.5,
      y = (1 - rig.headScreen.y) * h * 0.5
    const gap = Math.max(36, Math.min(79, h * 0.082))
    const top = Math.round(y - gap)
    const left = Math.round(Math.min(w - width - 14, x + gap))
    const clash =
      (left < 144 && top < (h <= 500 ? 207 : 339)) ||
      (left < 244 && top < 121) ||
      (left + width > w - 126 && top < 197)
    const offscreen = x < 2 || y < 10 || left < x + 22 || top < 10
    label.style.visibility = clash || offscreen ? 'hidden' : 'visible'
    label.style.translate = left + 'px ' + top + 'px'
  }
}
