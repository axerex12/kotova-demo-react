import { Fragment, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Polyline, Tooltip } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { OFFICE, CLEANERS, SITES, URGENT_SITES } from './data.js';
import { assignRandom, optimize, totalMinutes, timeline, formatTime } from './plan.js';
import { roadPath } from './route.js';

const COLORS = ['#d62728', '#2ca02c', '#1f77b4', '#ff7f0e']; // one per cleaner
const ALL_POINTS = [OFFICE, ...SITES, ...URGENT_SITES];
const toLatLng = (p) => [p.lat, p.lng]; // Leaflet wants [lat, lng] arrays

export default function App() {
  // Function form: assignRandom runs once on first render, not on every re-render.
  const [randomPlan, setRandomPlan] = useState(() => assignRandom(CLEANERS, SITES));
  const [optimized, setOptimized] = useState(false);

  // Derived, not stored: the shown plan always matches the two states above.
  const plan = optimized ? optimize(randomPlan) : randomPlan;
  const before = totalMinutes(randomPlan);
  const now = totalMinutes(plan);

  function newDay() {
    setRandomPlan(assignRandom(CLEANERS, SITES));
    setOptimized(false);
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>Siivousreitit</h1>
        <div className="buttons">
          <button type="button" onClick={newDay}>
            Arvo uudet työt
          </button>
          <button type="button" onClick={() => setOptimized(true)} disabled={optimized}>
            Optimoi reitit
          </button>
        </div>

        <p className="total">
          Ajoa yhteensä <strong>{Math.round(now)} min</strong>
          {optimized && ` · säästö ${Math.round(before - now)} min`}
        </p>

        {plan.map((route, i) => (
          <section key={route.cleaner}>
            <h2 style={{ color: COLORS[i] }}>
              {route.cleaner} · {Math.round(route.minutes)} min ajoa
            </h2>
            <ol>
              {timeline(route.stops).map(({ stop, arrive, leave }) => (
                <li key={stop.name}>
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

        {plan.map((route, i) => (
          <Fragment key={route.cleaner}>
            <Polyline positions={roadPath(OFFICE, route.stops)} pathOptions={{ color: COLORS[i] }} />
            {route.stops.map((stop, n) => (
              <CircleMarker key={stop.name} center={toLatLng(stop)} radius={7} pathOptions={{ color: COLORS[i] }}>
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
