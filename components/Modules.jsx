import { lazy, Suspense } from 'react'
import Column from '../components/Column'
import ErrorBoundary from '../components/ErrorBoundary'
import Module from '../components/Module'
import NotFound from '../modules/NotFound'
import Welcome from '../modules/Welcome'
import useStore from '../utils/store'
import { useShallow } from 'zustand/react/shallow'
import { resolveActiveMode } from '../utils/modeResolver'

const availableModules = {
  weather: lazy(() => import('../modules/Weather')),
  clock: lazy(() => import('../modules/Clock')),
  countdown: lazy(() => import('../modules/Countdown')),
  feed: lazy(() => import('../modules/Feed')),
  discover: lazy(() => import('../modules/Discover')),
  calendar: lazy(() => import('../modules/Calendar')),
  todo: lazy(() => import('../modules/TodoList')),
  morningRoutine: lazy(() => import('../modules/MorningRoutine')),
  webStats: lazy(() => import('../modules/WebStats')),
  welcome: Welcome,
  notfound: NotFound
}

export default function Modules ({ moduleRenderer = null }) {
  const [settings, modules, setModules, moveModule, setError, activeMode, detectedIp] = useStore(useShallow((store) => [store.settings, store.modules, store.setModules, store.moveModule, store.setError, store.activeMode, store.detectedIp]))
  const gridClassName = 'grid__cols-' + (settings.columns ?? 3)
  // Resolve the mode once per render. When editing (moduleRenderer provided),
  // show every module regardless of mode so the user can toggle visibility.
  const resolvedMode = moduleRenderer
    ? null
    : resolveActiveMode(settings.modes || [], activeMode, { ip: detectedIp, now: new Date() })

  return (
    <ul className={`grid ${gridClassName}`}>
      {[...Array(+(settings.columns ?? 3)).keys()].map((column) => {
        return (
          <Column
            key={column}
            column={column}
            length={(modules[column] ?? []).length}
            moveModule={moveModule}
          >
            <ul className='modules'>
              {(modules[column] ?? [])
                .map((module, index) => ({ module, index }))
                .filter(({ module }) => {
                  if (!module || !module.type) return false
                  if (!resolvedMode) return true
                  return !(module.hiddenInModes || []).includes(resolvedMode)
                })
                .map(({ module, index }) => {
                  const ModuleComponent =
                  availableModules[module.type] ?? availableModules.notfound

                  return (
                    <Module
                      key={module.id}
                      type={module.type}
                      id={module.id}
                      column={column}
                      index={index}
                      moveModule={moveModule}
                      hiddenOnDevices={module.hiddenOnDevices || []}
                    >
                      <ErrorBoundary
                        setError={setError}
                        errorKey={`module:${module.id}`}
                      >
                        <Suspense fallback={null}>
                          {moduleRenderer
                            ? (
                                moduleRenderer(module, index)
                              )
                            : (
                              <ModuleComponent
                                configuration={module}
                                updateModuleConfiguration={(configuration) => {
                                  modules[column][index] = configuration
                                  setModules([...modules])
                                }}
                              />
                              )}
                        </Suspense>
                      </ErrorBoundary>
                    </Module>
                  )
                })}
            </ul>
          </Column>
        )
      })}
    </ul>
  )
}
