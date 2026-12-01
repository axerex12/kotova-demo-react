import { Fragment, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { OFFICE, CLEANERS, SITES, URGENT_SITES } from './data.js';
import { assignRandom, optimize, insertCheapest, markSick, addSubstitute, totalMinutes, timeline, formatTime } from './plan.js';
import { roadPath } from './route.js';

const COLORS = ['#d62728', '#2ca02c', '#1f77b4', '#ff7f0e', '#9467bd', '#8c564b']; // one per cleaner
const colorOf = (i) => COLORS[i % COLORS.length]; // substitutes beyond 6 reuse colors
const ALL_POINTS = [OFFICE, ...SITES, ...URGENT_SITES];
const toLatLng = (p) => [p.lat, p.lng]; // Leaflet wants [lat, lng] arrays

export default function App() {
  // Function form: assignRandom runs once on first render, not on every re-render.
  const [plan, setPlan] = useState(() => assignRandom(CLEANERS, SITES));
  const [message, setMessage] = useState('');

  // The next reserve site not yet in a route or waiting, or undefined when all are used.
  const inUse = (site) => plan.waiting.includes(site) || plan.routes.some((route) => route.stops.includes(site));
  const nextUrgent = URGENT_SITES.find((site) => !inUse(site));

  // Runs one change to the plan and reports how total drive time moved.
  function apply(change, describe) {
    const next = change(plan);
    const diff = Math.round(totalMinutes(next) - totalMinutes(plan));
    setPlan(next);
    setMessage(`${describe(next)} (${diff > 0 ? '+' : ''}${diff} min ajoa)`);
  }

  // Shown after a change if some sites still have nobody.
  const waitingNote = (next) => (next.waiting.length ? `, ${next.waiting.length} kohdetta odottaa tekijää` : '');

  function newDay() {
    setPlan(assignRandom(CLEANERS, SITES));
    setMessage('');
  }

  const whoHas = (next, site) => next.routes.find((route) => route.stops.includes(site))?.cleaner ?? 'odottaa tekijää';

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Siivousreitit</h1>
        <div className="buttons">
          <button type="button" onClick={newDay}>
            Arvo uudet työt
          </button>
          <button type="button" onClick={() => apply(optimize, () => 'Reitit optimoitu')}>
            Optimoi reitit
          </button>
          <button
            type="button"
            disabled={!nextUrgent}
            onClick={() =>
              apply(
                (p) => insertCheapest(p, nextUrgent),
                (next) => `Kiireellinen työ ${nextUrgent.name} → ${whoHas(next, nextUrgent)}`,
              )
            }
          >
            Kiireellinen työ
          </button>
        </div>

        {plan.waiting.length > 0 && (
          <section className="waiting">
            <h2>Odottaa tekijää ({plan.waiting.length})</h2>
            <ul>
              {plan.waiting.map((site) => (
                <li key={site.name}>{site.name}</li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => {
                const name = `Sijainen ${plan.routes.length - CLEANERS.length + 1}`;
                apply((p) => addSubstitute(p, name), (next) => `${name} lisätty${waitingNote(next)}`);
              }}
            >
              Lisää sijainen
            </button>
          </section>
        )}

        <p className="total">
          Ajoa yhteensä <strong>{Math.round(totalMinutes(plan))} min</strong>
        </p>
        {message && (
          <p className="message" role="status">
            {message}
          </p>
        )}

        {plan.routes.map((route, i) => (
          <section key={route.cleaner}>
            <h2 style={{ color: colorOf(i) }}>
              {route.cleaner} · {route.sick ? 'sairaana' : `${Math.round(route.minutes)} min ajoa`}
              <button
                type="button"
                className="sick"
                disabled={route.sick}
                onClick={() => apply((p) => markSick(p, route.cleaner), (next) => `${route.cleaner} sairastui${waitingNote(next)}`)}
              >
                Sairas
              </button>
            </h2>
            <ol>
              {timeline(route.stops).map(({ stop, arrive, leave }) => (
                <li key={stop.name} className={URGENT_SITES.includes(stop) ? 'urgent' : undefined}>
                  <span className="time">
                    {formatTime(arrive)}–{formatTime(leave)}
                  </span>{' '}
                  {stop.name}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </aside>

      <MapContainer className="map" bounds={ALL_POINTS.map(toLatLng)}>
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        <CircleMarker center={toLatLng(OFFICE)} radius={10} pathOptions={{ color: 'black' }}>
          <Tooltip>{OFFICE.name}</Tooltip>
        </CircleMarker>

        {plan.waiting.map((site) => (
          <CircleMarker key={site.name} center={toLatLng(site)} radius={7} pathOptions={{ color: 'gray', dashArray: '4' }}>
            <Tooltip>Odottaa tekijää: {site.name}</Tooltip>
          </CircleMarker>
        ))}

        {plan.routes.map((route, i) => (
          <Fragment key={route.cleaner}>
            <Polyline positions={roadPath(OFFICE, route.stops)} pathOptions={{ color: colorOf(i) }} />
            {route.stops.map((stop, n) => (
              <CircleMarker key={stop.name} center={toLatLng(stop)} radius={7} pathOptions={{ color: colorOf(i) }}>
                <Tooltip>
                  {route.cleaner} {n + 1}. {stop.name}
                </Tooltip>
              </CircleMarker>
            ))}
          </Fragment>
        ))}
      </MapContainer>
    </div>
  );
}
