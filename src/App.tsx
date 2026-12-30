import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { Loader } from './components/Loader'
import { Navigation } from './components/Navigation'
import { Footer } from './components/Footer'
import { ProjectDetails, ProjectList } from './components/ProjectDetails'
import { useAudio } from './hooks/useAudio'
import { supports3D } from './hooks/useResponsive'
import { read, useExperience, free } from './store/experienceStore'
import type { Assets } from './experience/Scene/assets'
import { projects } from './data/projects'
import { personalInfo } from './data/personalInfo'
const loadScene = () => import('./experience/Scene')
const Scene = lazy(loadScene)
class SafeView extends Component<{ children: ReactNode }> {
  state = { error: false }
  static getDerivedStateFromError() {
    return { error: true }
  }
  componentDidCatch() {
    read().bypass()
  }
  render() {
    return this.state.error ? null : this.props.children
  }
}
export default function App() {
  const [assets, setAssets] = useState<Assets>()
  const [model, setModel] = useState<Assets['avatar']>()
  const { fallback, ready, panel, phase, target, missed } = useExperience(
    useShallow(({ fallback, ready, panel, phase, target, missed }) => ({
      fallback,
      ready,
      panel,
      phase,
      target,
      missed,
    })),
  )
  const stage = useRef<HTMLDivElement>(null)
  useAudio()
  const restoring = useRef(false)
  const returnFocus = useRef<HTMLElement | null>(null)
  useEffect(() => {
    const capture = (e: Event) => {
      if (!read().panel && e.target instanceof HTMLElement && stage.current?.contains(e.target))
        returnFocus.current = e.target
    }
    document.addEventListener('focusin', capture)
    return () => document.removeEventListener('focusin', capture)
  }, [])
  useEffect(() => {
    if (panel) {
      restoring.current = true
      return
    }
    if (!restoring.current || !ready || !free(phase)) return
    restoring.current = false
    if (document.activeElement !== document.body) return
    const trigger = returnFocus.current
    if (trigger?.isConnected && !trigger.matches(':disabled')) trigger.focus({ preventScroll: true })
    else
      stage.current
        ?.querySelector<HTMLElement>('[aria-controls="profile-bubble"],canvas')
        ?.focus({ preventScroll: true })
  }, [panel, phase, ready])
  useEffect(() => {
    if (!supports3D()) {
      read().bypass()
      return
    }
    let stopped = false
    const timer = setTimeout(() => {
      if (read().progress < 100) read().bypass()
    }, 16000)
    const load = import('./experience/Scene/assets').then((m) =>
      m.loadAssets((avatar) => {
        if (!stopped && !read().fallback) setModel(avatar)
      }),
    )
    Promise.all([load, loadScene()])
      .then(([data]) => {
        if (!stopped && !read().fallback) setAssets(data)
      })
      .catch(() => read().bypass())
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    let wheel = 0,
      last = 0
    function scroll(e: WheelEvent) {
      if (read().fallback || !read().ready || !free(read().phase) || read().panel || e.ctrlKey) return
      if (performance.now() - last > 210) wheel = 0
      last = performance.now()
      wheel += e.deltaY
      if (wheel > 70) {
        wheel = 0
        read().menu('contact')
      }
    }
    function keyboard(e: KeyboardEvent) {
      if (e.key.startsWith('Arrow')) stage.current?.querySelector('.cabinet')?.removeAttribute('data-cursor')
      if (e.key === 'Escape' && (read().panel || !free(read().phase))) {
        e.preventDefault()
        if (!read().closing) read().close()
      }
      if (
        read().panel === 'detail' &&
        ['ArrowLeft', 'ArrowRight'].includes(e.key) &&
        !(e.target instanceof HTMLVideoElement)
      ) {
        e.preventDefault()
        read().step(e.key === 'ArrowLeft' ? -1 : 1)
      }
    }
    window.addEventListener('wheel', scroll, { passive: true })
    window.addEventListener('keydown', keyboard)
    return () => {
      window.removeEventListener('wheel', scroll)
      window.removeEventListener('keydown', keyboard)
    }
  }, [])
  return (
    <main data-phase={phase} data-ready={ready} data-mode={fallback ? 'list' : 'scene'}>
      <div ref={stage} className={'stage' + (panel === 'contact' ? ' lifted' : '')} inert={!!panel || !ready}>
        {fallback ? (
          <div className="fallback">
            <h1>{personalInfo.fullName}</h1>
            <p>{personalInfo.role}</p>
            <ProjectList />
            <button onClick={() => read().menu('contact')}>Get in touch ↗</button>
          </div>
        ) : (
          <>
            <div
              className="cabinet"
              data-testid="machine"
              onPointerMove={(e) => {
                if (e.pointerType !== 'mouse') return
                const node = e.currentTarget,
                  rect = node.getBoundingClientRect()
                node.style.setProperty('--pointer-x', e.clientX - rect.left + 'px')
                node.style.setProperty('--pointer-y', e.clientY - rect.top + 'px')
                node.dataset.cursor = 'true'
              }}
              onPointerLeave={(e) => delete e.currentTarget.dataset.cursor}
            >
              <div data-speech="" aria-hidden="true" />
              <SafeView>
                <Suspense fallback={null}>{assets && <Scene assets={assets} />}</Suspense>
              </SafeView>
            </div>
            {ready && <Navigation />}
            <div
              className={
                'target' +
                (missed ? ' missed' : '') +
                (missed || (target >= 0 && free(phase)) ? ' active' : '')
              }
              role="status"
              aria-atomic="true"
            >
              {missed ? 'Missed! Try again' : free(phase) ? projects[target]?.shortTitle : ''}
            </div>
          </>
        )}
      </div>
      {!ready && (
        <SafeView>
          <Loader model={model} />
        </SafeView>
      )}
      {panel === 'contact' && <Footer />}
      {(panel === 'detail' || panel === 'index') && (
        <ProjectDetails model={fallback ? undefined : assets?.avatar} />
      )}
    </main>
  )
}
