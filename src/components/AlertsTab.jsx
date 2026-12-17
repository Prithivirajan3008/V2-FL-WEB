import { useEffect, useRef, useState } from 'react';
import client from '../api/client';

export default function AlertsTab({ device }) {
  const [alerts, setAlerts] = useState([]);
  const prevRef = useRef(null);

  useEffect(() => {
    async function poll() {
      try {
        const { data } = await client.get(`/api/devices/${device._id}`);
        const s = data.device.lastKnownStatus || {};
        const prev = prevRef.current;
        if (prev) {
          const next = [];
          if (prev.gpsEnabled !== s.gpsEnabled && s.gpsEnabled != null)
            next.push({ id: `gps-${Date.now()}`, type: s.gpsEnabled ? 'gps_on' : 'gps_off', message: `GPS turned ${s.gpsEnabled ? 'on' : 'off'}`, createdAt: new Date().toISOString() });
          if (prev.internetConnected !== s.internetConnected && s.internetConnected != null)
            next.push({ id: `net-${Date.now()}`, type: s.internetConnected ? 'internet_on' : 'internet_off', message: `Internet turned ${s.internetConnected ? 'on' : 'off'}`, createdAt: new Date().toISOString() });
          if (next.length) setAlerts((a) => [...next, ...a].slice(0, 200));
        }
        prevRef.current = s;
      } catch {}
    }
    poll();
    const id = setInterval(poll, 15000);
    return () => clearInterval(id);
  }, [device._id]);

  return (
    <div>
      {alerts.length === 0 && <p>No status changes yet. GPS and internet on/off events will appear here.</p>}
      {alerts.map((a) => (
        <div key={a.id} className={`alert-row alert-${a.type}`}>
          <strong>{a.type.replace('_', ' ')}</strong> — {a.message}
          <div style={{ color: '#64748b', fontSize: 12 }}>{new Date(a.createdAt).toLocaleString()}</div>
        </div>
      ))}
    </div>
  );
}