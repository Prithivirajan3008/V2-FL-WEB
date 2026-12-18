import { useCallback, useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import client from '../api/client';
import Icon from './Icon';
import { formatDate, timeAgo } from '../lib/media';

const markerIcon = L.divIcon({
  className: 'live-marker-wrap',
  html: '<div class="live-marker"><span></span></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

function Recenter({ lat, lng }) {
  const map = useMap();
  useEffect(() => {
    if (lat != null && lng != null) map.setView([lat, lng], map.getZoom(), { animate: true });
  }, [lat, lng, map]);
  return null;
}

function StatusChip({ ok, label, icon }) {
  const cls = ok === true ? 'ok' : ok === false ? 'bad' : 'unknown';
  const text = ok === true ? 'ON' : ok === false ? 'OFF' : 'Unknown';
  return (
    <div className={`stat-card ${cls}`}>
      <div className="stat-icon"><Icon name={icon} size={20} /></div>
      <div>
        <span>{label}</span>
        <strong>{text}</strong>
      </div>
    </div>
  );
}

export default function LocationTab({ device, liveEvent }) {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pulse, setPulse] = useState(0);

  const refresh = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const [devRes, historyRes] = await Promise.all([
        client.get(`/api/devices/${device._id}`),
        client.get(`/api/devices/${device._id}/location/history?limit=300`),
      ]);
      const d = devRes.data.device;
      setLatest((prev) => ({
        ...(prev || {}),
        ping: d.lastLocation?.lat != null ? d.lastLocation : (prev?.ping || null),
        deviceStatus: d.lastKnownStatus || prev?.deviceStatus || null,
        lastSeenAt: d.lastSeenAt || prev?.lastSeenAt || null,
      }));
      setHistory(historyRes.data.rows || []);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load location');
    } finally {
      setLoading(false);
    }
  }, [device._id]);

  useEffect(() => {
    setLatest(null);
    setHistory([]);
    setPulse(0);
    refresh(true);
    const id = setInterval(() => refresh(false), 60000);
    return () => clearInterval(id);
  }, [refresh]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id) return;
    if (ev.type === 'device.location' && ev.location?.lat != null) {
      const loc = ev.location;
      setLatest((prev) => ({
        ...(prev || {}),
        ping: loc,
        lastSeenAt: new Date().toISOString(),
      }));
      setHistory((prev) => {
        if (prev.some((p) => p.capturedAt === loc.capturedAt)) return prev;
        return [...prev, {
          lat: loc.lat,
          lng: loc.lng,
          accuracyMeters: loc.accuracyMeters,
          capturedAt: loc.capturedAt,
        }];
      });
      setPulse((p) => p + 1);
    } else if (ev.type === 'device.status') {
      setLatest((prev) => ({
        ...(prev || {}),
        deviceStatus: ev.lastKnownStatus || prev?.deviceStatus || null,
        lastSeenAt: ev.lastSeenAt || prev?.lastSeenAt || null,
      }));
    }
  }, [liveEvent?.seq, device._id]);

  const status = latest?.deviceStatus;
  const ping = latest?.ping;
  const path = history
    .filter((p) => p.lat != null && p.lng != null)
    .map((p) => [p.lat, p.lng]);

  if (loading && !latest) {
    return <div className="loading-row"><span className="spinner" /> Loading location…</div>;
  }

  return (
    <div className="location-page">
      <div className="stats-row">
        <StatusChip ok={status?.gpsEnabled} label="GPS" icon="pin" />
        <StatusChip ok={status?.internetConnected} label="Internet" icon="wifi" />
        <div className="stat-card">
          <div className="stat-icon"><Icon name="refresh" size={20} /></div>
          <div>
            <span>Last update</span>
            <strong>{latest?.lastSeenAt ? timeAgo(latest.lastSeenAt) : '—'}</strong>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon"><Icon name="chart" size={20} /></div>
          <div>
            <span>History points</span>
            <strong>{history.length}</strong>
          </div>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      {!ping && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="pin" size={32} /></div>
          <h3>No location reported yet</h3>
          <p>Open the phone app and turn on GPS and tracking. The first point appears here in a few seconds.</p>
        </div>
      )}

      {ping && (
        <div className="location-grid">
          <div className="map-card card flush">
            <MapContainer
              key={device._id}
              center={[ping.lat, ping.lng]}
              zoom={16}
              style={{ height: '100%', width: '100%' }}
              zoomControl={false}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; OpenStreetMap contributors'
              />
              <Recenter lat={ping.lat} lng={ping.lng} />
              {path.length > 1 && (
                <Polyline positions={path} color="#6366f1" weight={4} opacity={0.65} />
              )}
              <Marker position={[ping.lat, ping.lng]} icon={markerIcon}>
                <Popup>
                  <strong>{device.label}</strong>
                  <br />
                  {formatDate(ping.capturedAt)}
                  <br />
                  Accuracy: {ping.accuracyMeters ? `${Math.round(ping.accuracyMeters)} m` : 'n/a'}
                </Popup>
              </Marker>
            </MapContainer>
            <div className="map-live-badge"><span className="pulse-dot" /> Live updates</div>
          </div>

          <div className="location-side">
            <div className="card coord-card" key={pulse}>
              <span className="eyebrow">Current position</span>
              <h3>{device.label}</h3>
              <div className="coord-grid">
                <div><span>Latitude</span><strong>{Number(ping.lat).toFixed(6)}</strong></div>
                <div><span>Longitude</span><strong>{Number(ping.lng).toFixed(6)}</strong></div>
              </div>
              <div className="coord-meta">
                <span><Icon name="pin" size={15} /> Accuracy {ping.accuracyMeters ? `${Math.round(ping.accuracyMeters)} m` : 'n/a'}</span>
                <span><Icon name="refresh" size={15} /> Captured {timeAgo(ping.capturedAt)}</span>
              </div>
              <a
                className="btn btn-primary full"
                href={`https://www.openstreetmap.org/?mlat=${ping.lat}&mlon=${ping.lng}#map=17/${ping.lat}/${ping.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                <Icon name="pin" size={16} /> Open in maps
              </a>
            </div>

            <div className="card history-card">
              <h3 className="card-title"><Icon name="list" size={18} /> Recent route</h3>
              {history.length === 0 && <p className="muted">No history points yet.</p>}
              <div className="history-list">
                {history.slice(-8).reverse().map((p, i) => (
                  <div className="history-row" key={`${p.capturedAt}-${i}`}>
                    <span className="history-dot" />
                    <div>
                      <strong>{Number(p.lat).toFixed(5)}, {Number(p.lng).toFixed(5)}</strong>
                      <span>{formatDate(p.capturedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
