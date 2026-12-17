import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import client from '../api/client';

// Default leaflet marker icons don't load from the CDN bundle automatically in Vite.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

export default function LocationTab({ device }) {
  const [latest, setLatest] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    setLoading(true);
    try {
      const [devRes, historyRes] = await Promise.all([
        client.get(`/api/devices/${device._id}`),
        client.get(`/api/devices/${device._id}/location/history?limit=100`),
      ]);
      const d = devRes.data.device;
      setLatest({
        ping: d.lastLocation || null,
        deviceStatus: d.lastKnownStatus || null,
        lastSeenAt: d.lastSeenAt,
      });
      setHistory(historyRes.data.rows || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
    // Poll every 20s while this tab is open so the map stays roughly live.
    const id = setInterval(refresh, 20000);
    return () => clearInterval(id);
  }, [device._id]);

  if (loading && !latest) return <p>Loading location…</p>;

  const status = latest?.deviceStatus;
  const gpsOn = status?.gpsEnabled;
  const netOn = status?.internetConnected;
  const ping = latest?.ping;

  return (
    <div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <StatusBanner ok={gpsOn} label="GPS" />
        <StatusBanner ok={netOn} label="Internet" />
        {latest?.lastSeenAt && (
          <span style={{ alignSelf: 'center', color: '#94a3b8', fontSize: 13 }}>
            Last check-in: {new Date(latest.lastSeenAt).toLocaleString()}
          </span>
        )}
      </div>

      {!ping && <p>No location reported yet for this device.</p>}

      {ping && (
        <div className="map-wrap">
          <MapContainer center={[ping.lat, ping.lng]} zoom={15} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; OpenStreetMap contributors'
            />
            <Marker position={[ping.lat, ping.lng]}>
              <Popup>
                {device.label}
                <br />
                {new Date(ping.capturedAt).toLocaleString()}
                <br />
                Accuracy: {ping.accuracyMeters ? `${Math.round(ping.accuracyMeters)}m` : 'n/a'}
              </Popup>
            </Marker>
            {history.length > 1 && (
              <Polyline positions={history.map((p) => [p.lat, p.lng]).reverse()} color="#38bdf8" weight={3} opacity={0.6} />
            )}
          </MapContainer>
        </div>
      )}
    </div>
  );
}

function StatusBanner({ ok, label }) {
  let text = `${label}: unknown`;
  let cls = 'status-unknown';
  if (ok === true) {
    text = `${label}: ON`;
    cls = 'status-ok';
  } else if (ok === false) {
    text = `${label}: OFF — can't get current fix`;
    cls = 'status-bad';
  }
  return (
    <span className="card" style={{ padding: '8px 14px', margin: 0 }}>
      <span className={`status-dot ${cls}`}></span>
      {text}
    </span>
  );
}
