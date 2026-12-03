import { TrashIcon, PlusIcon } from '@heroicons/react/24/outline'
import useStore from '../../utils/store'
import { useShallow } from 'zustand/react/shallow'

const WEEKDAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' }
]

const THEME_OPTIONS = [
  { value: '', label: '— inherit —' },
  { value: 'default', label: 'Default' },
  { value: 'black', label: 'Black Satin' },
  { value: 'green', label: 'Polished Nature' },
  { value: 'slate', label: 'Slate' },
  { value: 'canvas', label: 'Canvas' },
  { value: 'mocha', label: 'Mocha' },
  { value: 'breeze', label: 'Breeze' }
]

const PRECONDITION_OPTIONS = [
  { value: 'none', label: 'None (fallback)' },
  { value: 'time', label: 'Time window' },
  { value: 'ip', label: 'IP range' }
]

const emptyPrecondition = (type) => {
  if (type === 'time') return { type: 'time', days: [1, 2, 3, 4, 5], from: '09:00', to: '17:00' }
  if (type === 'ip') return { type: 'ip', cidrs: [''] }
  return null
}

const newId = () => (Math.random() + 1).toString(36).substring(2)

export default function ModesSettings () {
  const [settings, setSettings] = useStore(useShallow((store) => [store.settings, store.setSettings]))
  const modes = Array.isArray(settings.modes) ? settings.modes : []

  const updateMode = (id, patch) => {
    setSettings({
      ...settings,
      modes: modes.map((mode) => (mode.id === id ? { ...mode, ...patch } : mode))
    })
  }

  const removeMode = (mode) => {
    if (!window.confirm(`Really remove mode "${mode.name || mode.id}"?`)) return
    setSettings({ ...settings, modes: modes.filter((item) => item.id !== mode.id) })
  }

  const addMode = () => {
    setSettings({
      ...settings,
      modes: [...modes, { id: newId(), name: `Mode ${modes.length + 1}` }]
    })
  }

  return (
    <div className='settings__section'>
      <div className='settings__header'>
        <h2 className='settings__heading'>Modes</h2>
        <p className='settings__description'>
          Modes let the dashboard switch between different sets of modules and
          themes. The auto selector picks the first mode whose precondition
          matches; you can always override from the top bar.
        </p>
      </div>

      <ul className='modes-editor'>
        {modes.map((mode) => (
          <li key={mode.id} className='modes-editor__item'>
            <div className='modes-editor__header'>
              <h3 className='modes-editor__title'>{mode.name || 'Unnamed mode'}</h3>
              <button
                type='button'
                className='header__button header__button--danger modes-editor__delete'
                onClick={() => removeMode(mode)}
                aria-label='Remove mode'
              >
                <TrashIcon className='header__icon' aria-hidden='true' />
              </button>
            </div>

            <div className='settings__form-row'>
              <div className='settings__form-group' style={{ gridColumn: 'span 6' }}>
                <label className='settings__label'>Name</label>
                <input
                  type='text'
                  className='settings__input'
                  value={mode.name ?? ''}
                  onChange={(event) => updateMode(mode.id, { name: event.target.value })}
                />
              </div>

              <div className='settings__form-group' style={{ gridColumn: 'span 3' }}>
                <label className='settings__label'>Theme override</label>
                <select
                  className='settings__input'
                  value={mode.theme ?? ''}
                  onChange={(event) => updateMode(mode.id, { theme: event.target.value || undefined })}
                >
                  {THEME_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <div className='settings__form-group' style={{ gridColumn: 'span 3' }}>
                <label className='settings__label'>Precondition</label>
                <select
                  className='settings__input'
                  value={mode.precondition?.type ?? 'none'}
                  onChange={(event) =>
                    updateMode(mode.id, { precondition: emptyPrecondition(event.target.value) ?? undefined })}
                >
                  {PRECONDITION_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {mode.precondition?.type === 'time' && (
              <div className='settings__form-row modes-editor__precondition'>
                <div className='settings__form-group' style={{ gridColumn: 'span 12' }}>
                  <label className='settings__label'>Active on</label>
                  <div className='modes-editor__days'>
                    {WEEKDAYS.map((day) => {
                      const active = (mode.precondition.days ?? []).includes(day.value)
                      return (
                        <button
                          key={day.value}
                          type='button'
                          className={`mode-switcher__button ${active ? 'mode-switcher__button--active' : ''}`}
                          onClick={() => {
                            const days = active
                              ? mode.precondition.days.filter((d) => d !== day.value)
                              : [...(mode.precondition.days ?? []), day.value]
                            updateMode(mode.id, { precondition: { ...mode.precondition, days } })
                          }}
                        >
                          {day.label}
                        </button>
                      )
                    })}
                  </div>
                </div>
                <div className='settings__form-group' style={{ gridColumn: 'span 6' }}>
                  <label className='settings__label'>From</label>
                  <input
                    type='time'
                    className='settings__input'
                    value={mode.precondition.from ?? ''}
                    onChange={(event) =>
                      updateMode(mode.id, { precondition: { ...mode.precondition, from: event.target.value } })}
                  />
                </div>
                <div className='settings__form-group' style={{ gridColumn: 'span 6' }}>
                  <label className='settings__label'>To</label>
                  <input
                    type='time'
                    className='settings__input'
                    value={mode.precondition.to ?? ''}
                    onChange={(event) =>
                      updateMode(mode.id, { precondition: { ...mode.precondition, to: event.target.value } })}
                  />
                </div>
              </div>
            )}

            {mode.precondition?.type === 'ip' && (
              <div className='settings__form-row modes-editor__precondition'>
                <div className='settings__form-group' style={{ gridColumn: 'span 12' }}>
                  <label className='settings__label'>IP ranges (CIDR, one per line)</label>
                  <textarea
                    className='settings__input'
                    rows={3}
                    value={(mode.precondition.cidrs ?? []).join('\n')}
                    onChange={(event) =>
                      updateMode(mode.id, {
                        precondition: {
                          ...mode.precondition,
                          cidrs: event.target.value.split('\n').map((line) => line.trim()).filter(Boolean)
                        }
                      })}
                    placeholder='10.0.0.0/8&#10;192.168.1.0/24'
                  />
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      <button type='button' className='button button--primary' onClick={addMode}>
        <PlusIcon className='header__icon' aria-hidden='true' /> Add mode
      </button>
    </div>
  )
}
