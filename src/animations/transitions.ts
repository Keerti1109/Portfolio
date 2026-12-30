import gsap from 'gsap'
import { useLayoutEffect, useRef } from 'react'
import { reduced } from '../hooks/useResponsive'
import { read, useExperience } from '../store/experienceStore'

export const transitions = { enter: 0.29, leave: 0.205, stagger: 0.047, detail: 0.37 }
export function revealDetails(article: HTMLElement) {
  const tween = gsap.fromTo(
    article.querySelectorAll('[data-reveal]'),
    { opacity: 0, y: 16 },
    {
      opacity: 1,
      y: 0,
      stagger: transitions.stagger,
      duration: transitions.detail,
      ease: 'power3.out',
      clearProps: 'opacity,transform',
    },
  )
  return () => {
    tween.kill()
  }
}
export function useDialog() {
  const ref = useRef<HTMLDialogElement>(null!)
  const panel = useExperience((s) => s.panel)
  const closing = useExperience((s) => s.closing)
  useLayoutEffect(() => {
    const node = ref.current
    node.showModal()
    if (node.classList.contains('contact')) node.focus({ preventScroll: true })
    return () => node.close()
  }, [])
  useLayoutEffect(() => {
    const node = ref.current
    if (reduced()) {
      if (closing) read().finishClose()
      return
    }
    node.toggleAttribute('data-closing', closing)
    if (closing) node.querySelector('video')?.pause()
    const cut = panel === 'detail' ? read().cover : ''
    const full = 'inset(0% 0% 0% 0% round 0px)'
    if (cut) {
      const tween = closing
        ? gsap.to(node, {
            opacity: 0.05,
            clipPath: cut,
            duration: 0.34,
            ease: 'power2.inOut',
            onComplete: () => read().finishClose(),
          })
        : gsap.fromTo(
            node,
            { opacity: 0.32, clipPath: cut, y: 0 },
            {
              opacity: 1,
              clipPath: full,
              duration: 0.46,
              ease: 'power3.inOut',
              clearProps: 'clipPath,transform',
            },
          )
      return () => {
        tween.kill()
      }
    }
    node.style.removeProperty('clip-path')
    const tween = closing
      ? gsap.to(node, {
          opacity: 0,
          y: 14,
          duration: transitions.leave,
          ease: 'power2.in',
          onComplete: () => read().finishClose(),
        })
      : gsap.fromTo(
          node,
          { opacity: 0, y: 18 },
          { opacity: 1, y: 0, duration: transitions.enter, ease: 'power3.out' },
        )
    return () => {
      tween.kill()
    }
  }, [closing, panel])
  return ref
}
