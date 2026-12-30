import { useEffect, useRef, useState } from 'react'
import { ABOUT, numberOf, projects } from '../../data/projects'
import { personalInfo } from '../../data/personalInfo'
import { free, read, update, useExperience } from '../../store/experienceStore'
import { SoundControl } from '../SoundControl'
import styles from './navigation.module.css'
function Globe() {
  return (
    <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="2.8" aria-hidden="true">
      <g transform="rotate(23 50 50)">
        <circle cx="50" cy="50" r="47" />
        <ellipse cx="50" cy="50" rx="22" ry="47" />
        <ellipse cx="50" cy="50" rx="37" ry="47" />
        <path d="M3 50H97 M10 25Q50 35 90 25 M10 75Q50 65 90 75 M50 3V97" />
      </g>
    </svg>
  )
}
export function Navigation() {
  const { phase, collected, panel, complete, picking, shake, target } = useExperience()
  const [displayed, setDisplayed] = useState(collected.length)
  useEffect(() => {
    if (!panel && free(phase) && collected.length !== displayed) setDisplayed(collected.length)
  }, [panel, phase, displayed, collected])
  const bubble = useExperience((s) => s.showProfile)
  const setBubble = (showProfile: boolean) => update({ showProfile })
  const profile = useRef<HTMLButtonElement>(null)
  const about = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!bubble) return
    if (panel || !free(phase)) {
      setBubble(false)
      return
    }
    const dismiss = (e: PointerEvent) => {
      if (!(e.target as Element).closest('#profile-bubble, [aria-controls="profile-bubble"]'))
        setBubble(false)
    }
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBubble(false)
        about.current?.focus()
      }
    }
    profile.current?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [bubble, panel, phase])
  const busy = !free(phase)
  const grab = () => {
    const state = read()
    if (free(state.phase)) state.grab(state.target < 0 ? 5 : state.target)
  }
  return (
    <header
      className={styles.hud}
      data-complete={complete}
      data-seat={target === ABOUT && !panel}
      data-carrying={!free(phase)}
      data-aiming={phase === 'AIMING'}
      data-grabbing={phase === 'DESCENDING' || phase === 'OPENING'}
    >
      <div className={styles.rail} aria-hidden="true">
        <span>Grab a prize</span>
        <span>{personalInfo.fullName} &nbsp; ✳ &nbsp; 2026</span>
      </div>
      <div className={styles.station}>
        <nav aria-label="Portfolio">
          <button disabled={busy} onClick={() => read().menu('index')}>
            Projects
          </button>
          <button
            data-picked={picking && phase === 'DESCENDING'}
            disabled={busy}
            onClick={() => read().random()}
          >
            Random pick
          </button>
          <button
            disabled={busy}
            className={styles.black}
            ref={about}
            aria-expanded={bubble}
            aria-controls="profile-bubble"
            onClick={() => setBubble(!bubble)}
          >
            About {personalInfo.name}
          </button>
          <button
            disabled={busy}
            onClick={() => {
              update({ shake: read().shake + 1 })
            }}
          >
            <span key={shake} data-shaking={shake > 0}>
              Shake it
            </span>
          </button>
          <button disabled={busy} onClick={() => read().menu('contact')}>
            Contact
          </button>
          <div
            className={styles.ticket}
            aria-live="polite"
            aria-atomic="true"
            aria-label={collected.length + ' of ' + projects.length + ' collected'}
          >
            <div>
              <strong key={displayed} data-increment={displayed > 0}>
                {numberOf(displayed - 1)}
              </strong>
              <small>/ {numberOf(projects.length - 1)}</small>
            </div>
            <div className={styles.code} />
            <span>Prizes</span>
            <i />
            <i />
            <i />
            <i />
          </div>
          <div className={styles.black}>{complete ? 'All collected' : 'Collected'}</div>
        </nav>
        <SoundControl />
      </div>
      <div className={styles.right}>
        <h1 aria-label={personalInfo.fullName}>
          {personalInfo.name}
          <Globe />
        </h1>
        <div className={styles.instructions}>
          <span className={styles.mouse}>Move to aim</span>
          <span className={styles.touch}>{phase === 'AIMING' ? 'Edge to pan' : 'Drag to aim'}</span>
          <b>001</b>

          <span className={styles.mouse}>Click to grab</span>
          <span className={styles.touch}>Tap to grab</span>
          <b>002</b>
        </div>
      </div>
      {bubble && (
        <div className={styles.bubble} id="profile-bubble">
          <button ref={profile} onClick={() => read().direct(ABOUT)}>
            Meet {personalInfo.name}
            <br />
            View profile ↗
          </button>
          <a aria-label="LinkedIn" href={personalInfo.linkedin} target="_blank" rel="noreferrer">
            in
          </a>
        </div>
      )}
      <button
        className={styles.grab}
        aria-label={phase === 'AIMING' && target >= 0 ? 'Grab ' + projects[target].shortTitle : 'Grab'}
        disabled={busy}
        onPointerUp={(event) => {
          // The browser may suppress the compatibility click after a drag.
          if (event.isPrimary && event.pointerType === 'touch') grab()
        }}
        onClick={grab}
      >
        Grab ↓
      </button>
    </header>
  )
}
