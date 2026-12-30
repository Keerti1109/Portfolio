import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { projects, ABOUT, numberOf } from '../../data/projects'
import { read, useExperience } from '../../store/experienceStore'
import { revealDetails, useDialog } from '../../animations/transitions'
import { reduced } from '../../hooks/useResponsive'
import { personalInfo } from '../../data/personalInfo'
import { Links } from '../Footer'
import type { Group } from 'three'
import styles from './projects.module.css'
export function ProjectList() {
  const collected = useExperience((s) => s.collected)
  return (
    <div className={styles.index}>
      {projects.map((p, i) => (
        <button
          key={p.title}
          data-seen={collected.includes(i)}
          aria-label={
            (p.shortTitle === p.title ? p.title : p.shortTitle + ' — ' + p.title) +
            (collected.includes(i) ? ', collected' : '')
          }
          onClick={() => read().direct(i)}
        >
          <small>{numberOf(i)}</small>
          <i style={{ background: p.color }} />
          {p.shortTitle}
          <em>{p.title === p.shortTitle ? p.label : p.title}</em>
          <span>{collected.includes(i) ? '✓' : '↗'}</span>
        </button>
      ))}
    </div>
  )
}

function Illustration() {
  return <img src={projects[ABOUT].images[0]} alt="Illustration of Kirti in a navy suit" />
}
// A visitor can open About after a deployment has retired the lazy chunk.
// Keep the profile and its navigation usable even if the viewer cannot load.
const Portrait = lazy(() => import('./Portrait').catch(() => ({ default: Illustration })))
export function ProjectDetails({ model }: { model?: Group }) {
  const dialog = useDialog(),
    { panel, selected } = useExperience(),
    p = projects[selected]
  const content = useRef<HTMLElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const index = panel === 'index'
  useLayoutEffect(() => {
    const el = dialog.current!
    el.scrollTop = 0
    el.removeAttribute('data-scrolled')
    el.querySelector<HTMLElement>('#panel-title')?.focus({ preventScroll: true })
    if (!content.current || reduced()) return
    return revealDetails(content.current)
  }, [selected, panel, dialog])
  function demo() {
    const film = video.current
    if (!film) return
    film.scrollIntoView({ block: 'center', behavior: reduced() ? 'instant' : 'smooth' })
    film.focus({ preventScroll: true })
    void film.play().catch(() => {
      /* Native controls remain available when autoplay is blocked. */
    })
  }
  return (
    <dialog
      className={index ? styles.dialog : styles.showcase}
      ref={dialog}
      aria-labelledby="panel-title"
      onCancel={(e) => {
        e.preventDefault()
        read().close()
      }}
    >
      <header>
        {index ? (
          <h2 tabIndex={-1} id="panel-title">
            Portfolio index
          </h2>
        ) : (
          <button className={styles.receipt} aria-label="All projects" onClick={() => read().menu('index')}>
            <span>You caught</span>
            <i />
            <small>{p.label}</small>
            <strong>{p.shortTitle}</strong>
          </button>
        )}
        <button aria-label="Close" onClick={() => read().close()}>
          {index ? 'Close' : 'Exit'} <span>Esc</span>
        </button>
      </header>
      {index ? (
        <ProjectList />
      ) : (
        <>
          <div className={styles.leftRail} aria-hidden="true">
            {personalInfo.fullName}
          </div>
          <div className={styles.rightRail} aria-hidden="true">
            {p.video || p.sections ? 'Scroll to see more' : personalInfo.fullName}
          </div>
          <article
            ref={content}
            key={selected}
            className={styles.detail}
            onScroll={(event) => {
              dialog.current?.toggleAttribute('data-scrolled', event.currentTarget.scrollTop > 70)
            }}
          >
            <div className={p.video ? styles.caseStudy : styles.book}>
              <div
                className={styles.art}
                data-reveal
                style={{
                  backgroundColor: p.color,
                  backgroundImage: p.tile ? 'url(' + p.tile + ')' : undefined,
                  backgroundSize: 'clamp(185px,20vw,345px)',
                }}
              >
                {selected === ABOUT ? (
                  <Suspense fallback={<Illustration />}>
                    {model ? <Portrait model={model} /> : <Illustration />}
                  </Suspense>
                ) : (
                  <img src={p.images[0]} alt={p.shortTitle + ' artwork'} />
                )}
              </div>
              {p.video && (
                <figure className={styles.film} data-reveal>
                  <video
                    ref={video}
                    src={p.video}
                    poster={p.poster}
                    controls
                    playsInline
                    preload="none"
                    aria-label={p.title + ' concept demonstration'}
                  />
                  <figcaption>{p.shortTitle} &nbsp; / &nbsp; Concept demo</figcaption>
                </figure>
              )}
              <div className={styles.info}>
                <small data-reveal>
                  {numberOf(selected)} / {numberOf(projects.length - 1)} &nbsp; {p.year}
                </small>
                <h2 tabIndex={-1} id="panel-title" data-reveal>
                  {p.title}
                </h2>
                <h3 data-reveal>{p.category}</h3>
                <p data-reveal>{p.description}</p>
                {p.sections?.map(({ heading, rows }) => (
                  <section data-reveal className={styles.records} key={heading}>
                    <h3>{heading}</h3>
                    <dl>
                      {rows.map(([title, detail]) => (
                        <div key={title}>
                          <dt>{title}</dt>
                          <dd>{detail}</dd>
                        </div>
                      ))}
                    </dl>
                  </section>
                ))}
                {selected === ABOUT && (
                  <p className={styles.languages}>
                    <strong>Languages</strong> {personalInfo.languages.join(', ')}
                  </p>
                )}
                {p.stack.length > 0 && (
                  <ul data-reveal>
                    {p.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                )}
                <div className={styles.resources} data-reveal>
                  {selected === ABOUT && <Links />}
                  {selected !== ABOUT && !p.video && (
                    <a href={personalInfo.resume} download>
                      Résumé ↓
                    </a>
                  )}
                  {p.video && <button onClick={demo}>Play concept demo ↑</button>}
                  {p.github && (
                    <a href={p.github} target="_blank" rel="noreferrer">
                      GitHub ↗
                    </a>
                  )}
                  {p.live && (
                    <a href={p.live} target="_blank" rel="noreferrer">
                      Live site ↗
                    </a>
                  )}
                </div>
              </div>
            </div>
            {p.images.slice(1).map((src, i) => (
              <img key={src} src={src} loading="lazy" alt={p.title + ' project artwork ' + (i + 2)} />
            ))}
          </article>
          <nav>
            <button onClick={() => read().step(-1)}>← Previous</button>
            <button onClick={() => read().step(1)}>Next →</button>
          </nav>
        </>
      )}
    </dialog>
  )
}
