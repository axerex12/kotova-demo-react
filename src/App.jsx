import { Fragment, useState } from 'react';
import L from 'leaflet';
import { MapContainer, TileLayer, CircleMarker, Marker, Polyline, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { OFFICE, CLEANERS, SITES, URGENT_SITES } from './data.js';
import {
  assignRandom,
  optimize,
  insertCheapest,
  markSick,
  addSubstitute,
  changedCleaners,
  totalMinutes,
  timeline,
  formatTime,
  finishTime,
  DAY_END,
} from './plan.js';
import { roadPath } from './route.js';

// Okabe–Ito palette: stays distinguishable for colour-blind viewers.
const COLORS = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9'];
const colorOf = (i) => COLORS[i % COLORS.length]; // substitutes beyond 6 reuse colors
const ALL_POINTS = [OFFICE, ...SITES, ...URGENT_SITES];
const toLatLng = (p) => [p.lat, p.lng]; // Leaflet wants [lat, lng] arrays

// Numbered stop marker: the number identifies the stop without relying on colour.
const stopIcon = (n, color) =>
  L.divIcon({ className: 'stop-marker', html: `<span style="border-color:${color}">${n}</span>`, iconSize: [24, 24] });

export default function App() {
  // Function form: assignRandom runs once on first render, not on every re-render.
  const [plan, setPlan] = useState(() => assignRandom(CLEANERS, SITES));
  const [message, setMessage] = useState('');
  const [changed, setChanged] = useState([]); // cleaners whose route the last action touched
  const [focused, setFocused] = useState(null); // cleaner being pointed at, in the list or on the map
  const dimmed = (cleaner) => focused !== null && focused !== cleaner;

  // The next reserve site not yet in a route or waiting, or undefined when all are used.
  const inUse = (site) => plan.waiting.includes(site) || plan.routes.some((route) => route.stops.includes(site));
  const nextUrgent = URGENT_SITES.find((site) => !inUse(site));

  // Runs one change to the plan, reports how total drive time moved and marks the routes it touched.
  function apply(change, describe) {
    const next = change(plan);
    const diff = Math.round(totalMinutes(next) - totalMinutes(plan));
    setPlan(next);
    setChanged(changedCleaners(plan, next));
    setMessage(`${describe(next)} (${diff > 0 ? '+' : ''}${diff} min ajoa)`);
  }

  function newDay() {
    setPlan(assignRandom(CLEANERS, SITES));
    setChanged([]);
    setMessage('');
  }

  // Shown after a change if some sites still have nobody.
  const waitingNote = (next) => (next.waiting.length ? `, ${next.waiting.length} kohdetta odottaa tekijää` : '');
  const lateCount = plan.routes.filter((route) => finishTime(route.stops) > DAY_END).length;
  const whoHas = (next, site) => next.routes.find((route) => route.stops.includes(site))?.cleaner ?? 'odottaa tekijää';

  return (
    <div className="app">
      <aside className="sidebar">
        <header className="toolbar">
          <h1>Siivousreitit</h1>
          <p className="hint">Kokeile: optimoi reitit, merkitse joku sairaaksi tai lisää kiireellinen työ.</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => apply(optimize, () => 'Reitit optimoitu')}>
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
              Lisää kiireellinen työ
            </button>
            <button type="button" className="quiet" onClick={newDay}>
              Arvo uusi päivä
            </button>
          </div>
          <p className="total">
            Ajoa yhteensä <strong>{Math.round(totalMinutes(plan))} min</strong>
            {lateCount > 0 && (
              <span className="late">
                {' '}
                · {lateCount} yli työajan (klo {formatTime(DAY_END)})
              </span>
            )}
          </p>
          {/* Always rendered so screen readers announce new messages. */}
          <p className="message" role="status">
            {message}
          </p>
        </header>

        {plan.waiting.length > 0 && (
          <section className="waiting" aria-labelledby="waiting-title">
            <h2 id="waiting-title">Odottaa tekijää ({plan.waiting.length})</h2>
            <ul>
              {plan.waiting.map((site) => (
                <li key={site.name}>{site.name}</li>
              ))}
            </ul>
            <button
              type="button"
              className="primary"
              onClick={() => {
                const name = `Sijainen ${plan.routes.length - CLEANERS.length + 1}`;
                apply((p) => addSubstitute(p, name), (next) => `${name} lisätty${waitingNote(next)}`);
              }}
            >
              Lisää sijainen
            </button>
          </section>
        )}

        <ul className="routes">
          {plan.routes.map((route, i) => {
            const visits = timeline(route.stops);
            const isChanged = changed.includes(route.cleaner) && !route.sick;
            const finish = finishTime(route.stops);
            return (
              <li
                key={route.cleaner}
                className="route"
                style={{ '--route': colorOf(i) }}
                data-changed={isChanged}
                data-focused={focused === route.cleaner}
                // Mouse and keyboard (focus inside the row) both highlight the route on the map.
                onMouseEnter={() => setFocused(route.cleaner)}
                onMouseLeave={() => setFocused(null)}
                onFocus={() => setFocused(route.cleaner)}
                onBlur={() => setFocused(null)}
              >
                <div className="route-head">
                  <h2>{route.cleaner}</h2>
                  {isChanged && <span className="changed">muuttui</span>}
                  <span className="route-meta">
                    {route.sick ? 'Sairaana' : `${Math.round(route.minutes)} min ajoa · valmis `}
                    {!route.sick && (
                      <span className={finish > DAY_END ? 'late' : undefined}>
                        {formatTime(finish)}
                        {finish > DAY_END && ' – yli työajan'}
                      </span>
                    )}
                  </span>
                  <button
                    type="button"
                    className="small"
                    disabled={route.sick}
                    onClick={() =>
                      apply((p) => markSick(p, route.cleaner), (next) => `${route.cleaner} sairastui${waitingNote(next)}`)
                    }
                  >
                    Sairas
                  </button>
                </div>
                {visits.length > 0 && (
                  <ol className="stops">
                    {visits.map(({ stop, arrive, leave }) => (
                      <li key={stop.name}>
                        <span className="time">
                          {formatTime(arrive)}–{formatTime(leave)}
                        </span>
                        <span>
                          {stop.name}
                          {URGENT_SITES.includes(stop) && <span className="urgent"> kiire</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}
              </li>
            );
          })}
        </ul>
      </aside>

      <main className="map-region" aria-label="Kartta siivoojien reiteistä">
        {/* Fractional zoom lets the city fill a narrow phone screen instead of rounding down a whole level. */}
        <MapContainer className="map" bounds={ALL_POINTS.map(toLatLng)} zoomSnap={0.25}>
          <TileLayer
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          />

          <CircleMarker center={toLatLng(OFFICE)} radius={9} pathOptions={{ color: '#000c54', fillOpacity: 1 }}>
            <Tooltip>{OFFICE.name}</Tooltip>
          </CircleMarker>

          {plan.waiting.map((site) => (
            <CircleMarker key={site.name} center={toLatLng(site)} radius={8} pathOptions={{ color: '#6b6b6b', dashArray: '4' }}>
              <Tooltip>Odottaa tekijää: {site.name}</Tooltip>
            </CircleMarker>
          ))}

          {plan.routes.map((route, i) => (
            <Fragment key={route.cleaner}>
              <Polyline
                positions={roadPath(OFFICE, route.stops)}
                pathOptions={{
                  color: colorOf(i),
                  weight: focused === route.cleaner ? 7 : 4,
                  opacity: dimmed(route.cleaner) ? 0.15 : 1,
                }}
                eventHandlers={{
                  mouseover: () => setFocused(route.cleaner),
                  mouseout: () => setFocused(null),
                }}
              />
              {route.stops.map((stop, n) => (
                <Marker
                  key={stop.name}
                  position={toLatLng(stop)}
                  icon={stopIcon(n + 1, colorOf(i))}
                  opacity={dimmed(route.cleaner) ? 0.3 : 1}
                >
                  <Tooltip>
                    {route.cleaner} {n + 1}. {stop.name}
                  </Tooltip>
                </Marker>
              ))}
            </Fragment>
          ))}
        </MapContainer>
      </main>
    </div>
  );
}
