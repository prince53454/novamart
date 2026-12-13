import { useMemo, useState } from 'react';
import { CITIES, citiesByState, stateForCity } from '../lib/cities';

/**
 * City dropdown that also fills the state.
 * A city that is not in the list stays selected, and "Other city" opens free text.
 */
export default function CitySelect({ city, state, onChange, error }) {
  const groups = useMemo(() => citiesByState(), []);
  const known = useMemo(
    () => CITIES.some(([c]) => c.toLowerCase() === String(city || '').trim().toLowerCase()),
    [city]
  );
  const [other, setOther] = useState(() => Boolean(city) && !known);

  if (other) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">City</span>
          <input
            className={`input ${error ? 'input-error' : ''}`}
            value={city || ''}
            onChange={(e) => onChange({ city: e.target.value, state })}
            placeholder="Type your city"
          />
          {error && <span className="field-error">{error}</span>}
        </label>
        <label className="block">
          <span className="label">State</span>
          <input
            className="input"
            value={state || ''}
            onChange={(e) => onChange({ city, state: e.target.value })}
            placeholder="Type your state"
          />
        </label>
        <button
          type="button"
          onClick={() => setOther(false)}
          className="text-left text-[11.5px] font-semibold text-brand hover:underline sm:col-span-2"
        >
          Choose from the city list
        </button>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="block">
        <span className="label">City</span>
        <select
          className={`input ${error ? 'input-error' : ''}`}
          value={city || ''}
          onChange={(e) => {
            const value = e.target.value;
            if (value === '__other') {
              setOther(true);
              return;
            }
            onChange({ city: value, state: stateForCity(value) || state });
          }}
        >
          <option value="">Select city</option>
          {city && !known && <option value={city}>{city}</option>}
          {groups.map(([stateName, cities]) => (
            <optgroup key={stateName} label={stateName}>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </optgroup>
          ))}
          <option value="__other">Other city…</option>
        </select>
        {error && <span className="field-error">{error}</span>}
      </label>
      <label className="block">
        <span className="label">State</span>
        <input
          className={`input ${known ? 'bg-canvas' : ''}`}
          value={state || ''}
          readOnly={known}
          onChange={(e) => onChange({ city, state: e.target.value })}
          placeholder="Filled from the city"
        />
      </label>
    </div>
  );
}
