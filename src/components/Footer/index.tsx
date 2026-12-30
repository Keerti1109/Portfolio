import { read } from '../../store/experienceStore'
import { personalInfo as p } from '../../data/personalInfo'
import { useDialog } from '../../animations/transitions'
export function Links() {
  return (
    <div className="links">
      <a href={'mailto:' + p.email}>Email ↗</a>
      <a href={p.linkedin} target="_blank" rel="noreferrer">
        LinkedIn ↗
      </a>
      <a href={p.github} target="_blank" rel="noreferrer">
        GitHub ↗
      </a>
      <a href={p.resume} download>
        Résumé ↓
      </a>
    </div>
  )
}
export function Footer() {
  const ref = useDialog()
  return (
    <dialog
      ref={ref}
      className="contact"
      aria-labelledby="contact-heading"
      onCancel={(e) => {
        e.preventDefault()
        read().close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) read().close()
      }}
      onWheel={(e) => {
        if (e.deltaY < -15) read().close()
      }}
    >
      <button onClick={() => read().close()}>Back to arcade ↑</button>
      <div>
        <p>
          {p.fullName}
          <br />
          {p.role}
          <br />
          {p.location}
        </p>
        <Links />
        <a href={'mailto:' + p.email}>{p.email}</a>
        <a href={'tel:' + p.phone.replace(/\s/g, '')}>{p.phone}</a>
      </div>
      <h2 aria-label="Say hi" id="contact-heading">
        {[...'SAYHI'].map((letter, i) => (
          <span key={i}>{letter}</span>
        ))}
      </h2>
    </dialog>
  )
}
