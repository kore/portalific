import useStore from '../utils/store'
import { useShallow } from 'zustand/react/shallow'

export default function Welcome () {
  const [settings, setSettings, modules, setModules, setError] = useStore(useShallow((store) => [store.settings, store.setSettings, store.modules, store.setModules, store.setError]))

  const setSetting = (setting, value) => {
    setSettings({
      ...settings,
      [setting]: value
    })
  }

  return (
    <div className='welcome'>
      <h1 className='welcome__title'>
        <span className='welcome__subtitle'>
          Private, browser-based, open-source personal start page
        </span>
        <span className='welcome__main-title'>Portalific</span>
      </h1>
      <p className='welcome__intro'>
        Portalific shows your feeds, calendars, todos and other things that
        matter to you, arranged in columns. It runs in your browser and keeps
        your data there (with{' '}
        <a href='#privacy' className='welcome__link'>
          two exceptions
        </a>
        ). If you want the same portal on several devices, you can turn on
        sync, which can store your configuration end-to-end encrypted.
      </p>

      <h2 className='welcome__section-title'>Get Started</h2>
      <p className='welcome__text'>
        Hi
        <input
          type='text'
          name='name'
          id='name'
          value={settings.name ?? ''}
          onChange={(event) => setSetting('name', event.target.value)}
          placeholder='Your name'
          className='welcome__input welcome__input--name'
        />
        , start by choosing how many{' '}
        <label htmlFor='columns'>columns</label> you want (
        <select
          type='text'
          name='columns'
          id='columns'
          value={settings.columns ?? ''}
          onChange={(event) => setSetting('columns', event.target.value)}
          className='welcome__input welcome__input--columns'
        >
          <option value='1'>1</option>
          <option value='2'>2</option>
          <option value='3'>3</option>
          <option value='4'>4</option>
        </select>
        ). Then add modules in the settings dialog at the top right, and drag
        them between columns to arrange them. To try it out, you can
        <button
          id='add-module'
          onClick={() => {
            const newModules = [...modules]
            newModules[0].unshift({
              type: 'clock',
              id: 'firstModule-' + modules[0].length,
              showAnalogue: true,
              showSeconds: true
            })
            setModules(newModules)
          }}
          className='welcome__button'
        >
          add a clock module
        </button>
        and adjust it in the settings dialog afterwards.
      </p>
      <p className='welcome__text'>
        These modules are available. Each one is a plain React component, so
        you can also write your own:
      </p>
      <ul className='welcome__module-list' role='list'>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Feed Reader</h3>
          <p className='welcome__module-description'>
            The latest posts from a set of RSS and Atom feeds.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Discover Feed</h3>
          <p className='welcome__module-description'>
            One ranked feed across many sources. It learns from
            your likes and dislikes, lets you prioritise or hide
            posts by keyword, and imports and exports OPML.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Calendar</h3>
          <p className='welcome__module-description'>
            Appointments for the next seven days from your iCal
            calendars.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Todo list</h3>
          <p className='welcome__module-description'>
            A simple todo list that syncs with the rest of your
            portal.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Clock</h3>
          <p className='welcome__module-description'>
            Time and date, optionally with an analogue clock.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Countdown</h3>
          <p className='welcome__module-description'>
            Days left until the dates that matter to you.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Morning Routine</h3>
          <p className='welcome__module-description'>
            A guided daily stretching routine with timers.
          </p>
        </li>
        <li className='welcome__module-item'>
          <h3 className='welcome__module-title'>Access Statistics</h3>
          <p className='welcome__module-description'>
            Visitor numbers for your own websites from a stats
            endpoint.
          </p>
        </li>
      </ul>

      <h2 className='welcome__section-title'>Error Handling</h2>
      <p className='welcome__text'>
        Portalific fetches everything in your browser, so it also shows you
        errors right here. If a feed or calendar can&apos;t be loaded, a
        notification appears at the top right.
        <button
          id='add-error'
          onClick={() => {
            setError(
              'welcome:example',
              'An error example',
              'Created from the welcome screen to test errors.'
            )
          }}
          className='welcome__button'
        >
          Create an example error
        </button>{' '}
        to see what that looks like.
      </p>

      <h2 className='welcome__section-title' id='privacy'>
        Privacy
      </h2>
      <p className='welcome__text'>
        By default, all your data stays in your browser, in{' '}
        <a
          className='welcome__link'
          href='https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage'
        >
          Local Storage
        </a>
        .
      </p>
      <p className='welcome__text'>
        The first exception: browsers don&apos;t let a page load data from
        other domains{' '}
        <a
          className='welcome__link'
          href='https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS'
        >
          unless those domains allow it
        </a>
        , so feeds and calendars are fetched through a server-side proxy. In
        theory, that proxy could log which feeds and calendars you load. Ours
        doesn&apos;t, and its code{' '}
        <a
          className='welcome__link'
          href='https://github.com/kore/portalific/blob/main/docs/allowProxy.php'
        >
          is in the repository
        </a>
        . If you want to be completely sure, host Portalific and the proxy
        yourself.
      </p>
      <p className='welcome__text'>
        The second exception is sync between devices, which stores your
        configuration on a server. It is <strong>off</strong> by default and
        only runs if you turn it on. Set a password and your configuration is
        encrypted before it leaves your browser, so the server can&apos;t read
        it.
      </p>
    </div>
  )
}
