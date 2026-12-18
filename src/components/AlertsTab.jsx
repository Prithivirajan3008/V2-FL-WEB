import { useCallback, useEffect, useRef, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { formatDate } from '../lib/media';

export default function AlertsTab({ device, liveEvent }) {
  const [alerts, setAlerts] = useState([]);
  const prevRef = useRef(null);

  const handleStatus = useCallback((s, at) => {
    if (!s) return;
    const prev = prevRef.current;
    if (prev) {
      const next = [];
      if (prev.gpsEnabled !== s.gpsEnabled && s.gpsEnabled != null) {
        next.push({
          id: `gps-${Date.now()}`,
          type: s.gpsEnabled ? 'on' : 'off',
          title: `GPS turned ${s.gpsEnabled ? 'on' : 'off'}`,
          message: s.gpsEnabled ? 'Location sharing is active again.' : 'The phone cannot get a location fix while GPS is off.',
          createdAt: at || new Date().toISOString(),
        });
      }
      if (prev.internetConnected !== s.internetConnected && s.internetConnected != null) {
        next.push({
          id: `net-${Date.now() + 1}`,
          type: s.internetConnected ? 'on' : 'off',
          title: `Internet turned ${s.internetConnected ? 'on' : 'off'}`,
          message: s.internetConnected ? 'The phone is back online. Queued data is syncing.' : 'Live updates pause until the phone reconnects.',
          createdAt: at || new Date().toISOString(),
        });
      }
      if (next.length) setAlerts((a) => [...next, ...a].slice(0, 200));
    }
    prevRef.current = s;
  }, []);

  useEffect(() => {
    setAlerts([]);
    prevRef.current = null;
    let cancelled = false;
    async function poll() {
      try {
        const { data } = await client.get(`/api/devices/${device._id}`);
        if (!cancelled) handleStatus(data.device.lastKnownStatus || {}, new Date().toISOString());
      } catch { /* ignore */ }
    }
    poll();
    const id = setInterval(poll, 20000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [device._id, handleStatus]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id || ev.type !== 'device.status') return;
    handleStatus(ev.lastKnownStatus || {}, ev.lastSeenAt || new Date().toISOString());
  }, [liveEvent?.seq, device._id, handleStatus]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="bell" size={15} /> {alerts.length} alerts</span>
        </div>
      </div>

      {alerts.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="bell" size={30} /></div>
          <h3>No status changes yet</h3>
          <p>GPS and internet on/off events from {device.label} appear here in real time.</p>
        </div>
      )}

      <div className="alert-list">
        {alerts.map((a) => (
          <div key={a.id} className={`alert-card card alert-${a.type}`}>
            <div className="alert-icon"><Icon name={a.type === 'off' ? 'bell' : 'check'} size={19} /></div>
            <div className="alert-body">
              <strong>{a.title}</strong>
              <p>{a.message}</p>
            </div>
            <span className="alert-time">{formatDate(a.createdAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
