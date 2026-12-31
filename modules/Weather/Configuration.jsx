export default function WeatherConfiguration ({ configuration, setConfiguration }) {
  return (
    <div className='settings__section settings__section--border'>
      <div className='settings__header'>
        <h2 className='settings__heading'>Weather</h2>
        <p className='settings__description'>
          Use approximate coordinates for your town. These settings sync across
          devices and are sent through the portal proxy to Open-Meteo every 30 minutes.
        </p>
      </div>
      <div className='settings__form-row'>
        {['latitude', 'longitude'].map(key => (
          <div className='settings__form-group' key={key}>
            <label className='settings__label' htmlFor={key}>
              {key === 'latitude' ? 'Latitude (−90 to 90)' : 'Longitude (−180 to 180)'}
            </label>
            <input
              id={key}
              className='settings__input'
              type='number' step='any'
              min={key === 'latitude' ? -90 : -180}
              max={key === 'latitude' ? 90 : 180}
              value={configuration[key] ?? ''}
              onChange={event => setConfiguration(key, event.target.value)}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
