import { useExperience, read } from '../../store/experienceStore'
export function SoundControl() {
  const sound = useExperience((a) => a.sound)
  return (
    <div className={'audio' + (sound ? ' on' : '')} role="group" aria-label="Sound">
      <div>
        Sound
        <span>
          {[2, 6, 4, 12, 8, 3, 9, 4, 2].map((v, i) => (
            <i key={i} style={{ height: v, animationDelay: i * -0.2 + 's' }} />
          ))}
        </span>
      </div>
      {[true, false].map((enabled) => (
        <button
          key={String(enabled)}
          aria-pressed={sound === enabled}
          aria-label={enabled ? 'Sound on' : 'Sound off'}
          onClick={() => {
            if (sound !== enabled) read().toggle()
          }}
        >
          {enabled ? 'On' : 'Off'}
        </button>
      ))}
    </div>
  )
}
