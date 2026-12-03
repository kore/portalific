import { useState } from 'react'
import {
  DevicePhoneMobileIcon,
  DeviceTabletIcon,
  ComputerDesktopIcon,
  ChevronDownIcon,
  ChevronUpIcon
} from '@heroicons/react/24/outline'
import { XCircleIcon } from '@heroicons/react/24/outline'
import ShowHideButton from './ShowHideButton'

const DEVICES = [
  { id: 'mobile', label: 'Mobile', Icon: DevicePhoneMobileIcon },
  { id: 'tablet', label: 'Tablet', Icon: DeviceTabletIcon },
  { id: 'desktop', label: 'Desktop', Icon: ComputerDesktopIcon }
]

const summarizeDevices = (hiddenOnDevices) => {
  const visible = DEVICES.filter((device) => !hiddenOnDevices.includes(device.id))
  if (visible.length === DEVICES.length) return 'all devices'
  if (visible.length === 0) return 'no devices'
  return visible.map((device) => device.label.toLowerCase()).join(', ')
}

const summarizeModes = (modes, hiddenInModes) => {
  if (!modes || modes.length === 0) return null
  const visible = modes.filter((mode) => !hiddenInModes.includes(mode.id))
  if (visible.length === modes.length) return 'all modes'
  if (visible.length === 0) return 'no modes'
  return visible.map((mode) => mode.name).join(', ')
}

export default function ModuleVisibility ({
  hiddenOnDevices = [],
  hiddenInModes = [],
  modes = [],
  onToggleDevice,
  onToggleMode
}) {
  const [expanded, setExpanded] = useState(false)
  const modesSummary = summarizeModes(modes, hiddenInModes)

  return (
    <div className='module-visibility'>
      <button
        type='button'
        className='module-visibility__summary'
        onClick={() => setExpanded((value) => !value)}
        aria-expanded={expanded}
      >
        <span className='module-visibility__summary-text'>
          {summarizeDevices(hiddenOnDevices)}
          {modesSummary ? ` · ${modesSummary}` : ''}
        </span>
        {expanded
          ? <ChevronUpIcon className='module-visibility__chevron' aria-hidden='true' />
          : <ChevronDownIcon className='module-visibility__chevron' aria-hidden='true' />}
      </button>

      {expanded && (
        <div className='module-visibility__detail'>
          <div className='module-visibility__group'>
            <span className='module-visibility__label'>Devices</span>
            <div className='visibility-switcher'>
              {DEVICES.map(({ id, Icon }) => (
                <ShowHideButton
                  key={id}
                  hidden={hiddenOnDevices.includes(id)}
                  onClick={(hide) => onToggleDevice(id, hide)}
                >
                  <Icon className='visibility-switcher__icon' aria-hidden='true' />
                </ShowHideButton>
              ))}
            </div>
          </div>

          {modes.length > 0 && (
            <div className='module-visibility__group'>
              <span className='module-visibility__label'>Modes</span>
              <div className='visibility-switcher visibility-switcher--text'>
                {modes.map((mode) => {
                  const hidden = hiddenInModes.includes(mode.id)
                  return (
                    <button
                      key={mode.id}
                      type='button'
                      onClick={() => onToggleMode(mode.id, !hidden)}
                      className={`module-visibility__mode-chip ${
                        hidden
                          ? 'module-visibility__mode-chip--hidden'
                          : 'module-visibility__mode-chip--visible'
                      }`}
                    >
                      {hidden && <XCircleIcon className='module-visibility__mode-chip-icon' aria-hidden='true' />}
                      <span>{mode.name}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
