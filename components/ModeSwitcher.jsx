import useStore from '../utils/store'
import { useShallow } from 'zustand/react/shallow'
import { resolveActiveMode } from '../utils/modeResolver'

export default function ModeSwitcher () {
  const [settings, activeMode, detectedIp, setActiveMode] = useStore(
    useShallow((store) => [store.settings, store.activeMode, store.detectedIp, store.setActiveMode])
  )

  const modes = Array.isArray(settings.modes) ? settings.modes : []
  if (modes.length <= 1) return null

  const resolved = resolveActiveMode(modes, 'auto', { ip: detectedIp, now: new Date() })

  const buttons = [
    ...modes.map((mode) => ({ id: mode.id, label: mode.name })),
    { id: 'auto', label: 'Auto' }
  ]

  return (
    <div className='mode-switcher'>
      {buttons.map((button) => {
        const isSelected = activeMode === button.id
        const isAutoResolved = activeMode === 'auto' && button.id === resolved
        const className = [
          'mode-switcher__button',
          isSelected && 'mode-switcher__button--active',
          isAutoResolved && 'mode-switcher__button--auto-resolved'
        ].filter(Boolean).join(' ')

        return (
          <button
            key={button.id}
            type='button'
            className={className}
            onClick={() => setActiveMode(button.id)}
          >
            {button.label}
          </button>
        )
      })}
    </div>
  )
}
