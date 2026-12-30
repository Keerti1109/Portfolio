import { create } from 'zustand'
import { ABOUT, projects } from '../data/projects'
export type Phase =
  | 'IDLE'
  | 'AIMING'
  | 'DESCENDING'
  | 'OPENING'
  | 'GRABBING'
  | 'LIFTING'
  | 'RETURNING'
  | 'RELEASING'
  | 'PROJECT_REVEAL'
  | 'PROJECT_OPEN'
  | 'RESETTING'
export type Panel = 'index' | 'contact' | 'detail' | null
export const free = (phase: Phase) => phase === 'IDLE' || phase === 'AIMING'
export const soundKey = 'kirti-sound'
const initialSound = () => {
  try {
    return localStorage.getItem(soundKey) === 'on'
  } catch {
    return false
  }
}
interface State {
  phase: Phase
  closing: boolean
  finishClose: () => void
  panel: Panel
  selected: number
  target: number
  collected: number[]
  complete: boolean
  entering: boolean
  ready: boolean
  progress: number
  fallback: boolean
  sound: boolean
  showProfile: boolean
  picking: boolean
  shake: number
  missed: boolean
  aim: (target: number) => void
  grab: (target?: number) => void
  cover: string
  direct: (i: number, cover?: string) => void
  close: () => void
  menu: (panel: 'index' | 'contact') => void
  bypass: () => void
  toggle: () => void
  step: (amount: number) => void
  random: () => void
}
export const useExperience = create<State>((set, get) => ({
  phase: 'IDLE',
  panel: null,
  closing: false,
  selected: -1,
  target: -1,
  collected: [],
  complete: false,
  entering: false,
  ready: false,
  progress: 0,
  fallback: false,
  sound: initialSound(),
  showProfile: false,
  picking: false,
  shake: 0,
  missed: false,
  aim: (target) => {
    if (free(get().phase) && !get().panel) set({ target, phase: 'AIMING' })
  },
  grab: (target = get().target) => {
    if (!free(get().phase) || get().panel || !get().ready || get().fallback) return
    set({ target, phase: 'DESCENDING', missed: false })
  },
  cover: '',
  direct: (i, cover) => {
    if (get().closing || i < 0 || i >= projects.length) return
    set({
      selected: i,
      cover: cover ?? get().cover,
      phase: 'PROJECT_OPEN',
      panel: 'detail',
      collected: get().collected.includes(i) ? get().collected : [...get().collected, i],
    })
  },
  step: (n) => get().direct((get().selected + n + projects.length) % projects.length),
  menu: (panel) => {
    if (!get().closing) set({ panel, showProfile: false })
  },
  close: () => {
    if (get().closing || get().phase === 'RESETTING') return
    if (get().panel) set({ closing: true })
    else get().finishClose()
  },
  finishClose: () =>
    set({
      closing: false,
      picking: false,
      cover: '',
      panel: null,
      phase: get().fallback ? 'IDLE' : 'RESETTING',
      selected: -1,
      missed: false,
      showProfile: false,
    }),
  bypass: () =>
    set({
      fallback: true,
      showProfile: false,
      entering: false,
      ready: true,
      progress: 100,
      phase: get().panel === 'detail' ? 'PROJECT_OPEN' : 'IDLE',
    }),
  toggle: () => {
    const sound = !get().sound
    try {
      localStorage.setItem(soundKey, sound ? 'on' : 'off')
    } catch {
      /* private browsing */
    }
    set({ sound })
  },
  random: () => {
    const pool = projects.map((_, i) => i).filter((i) => i !== ABOUT && !get().collected.includes(i))
    const i = pool.length ? pool[Math.floor(Math.random() * pool.length)] : Math.floor(Math.random() * ABOUT)
    if (get().fallback) get().direct(i)
    else if (free(get().phase) && !get().panel && get().ready) {
      set({ picking: true })
      get().grab(i)
    }
  },
}))
export const read = useExperience.getState,
  update = useExperience.setState
