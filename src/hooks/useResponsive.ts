import { useSyncExternalStore } from 'react'
const listenVisibility = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener)
  return () => document.removeEventListener('visibilitychange', listener)
}
export function useHidden() {
  return useSyncExternalStore(listenVisibility, () => document.hidden)
}
const mq = matchMedia('(prefers-reduced-motion:reduce)')
export const reduced = () => mq.matches
export const useReducedMotion = () =>
  useSyncExternalStore((fn) => {
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, reduced)
export const lowPower = () =>
  navigator.hardwareConcurrency <= 4 ||
  ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4
// A phone can render at 2x with fewer pixels than a 1080p desktop at 1x.
// Budget by area so a high-density phone doesn't fall back to a 1x canvas.
export function maxDpr(view: 'machine' | 'loader' | 'profile' = 'machine') {
  const smallGpu = lowPower()
  if (view === 'profile') return Math.min(Math.max(1.5, devicePixelRatio), smallGpu ? 2.5 : 3)
  const budget = smallGpu ? (view === 'loader' ? 2_100_000 : 1_550_000) : 3_200_000
  const limit = Math.sqrt(budget / (innerWidth * innerHeight))
  const target = view === 'loader' ? Math.max(1.5, devicePixelRatio) : devicePixelRatio
  const dpr = Math.min(target, limit, view === 'loader' ? 2.5 : 2)
  return dpr < 1.2 ? 1 : dpr
}
export function supports3D() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
