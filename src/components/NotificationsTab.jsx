import { useCallback, useEffect, useMemo, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { formatDate } from '../lib/media';

export default function NotificationsTab({ device, liveEvent }) {
  const [rows, setRows] = useState([]);
  const [app, setApp] = useState('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const { data } = await client.get(`/api/devices/notifications/${device._id}`, {
        params: { limit: 300 },
      });
      setRows(data.rows || []);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, [device._id]);

  useEffect(() => {
    setRows([]);
    setApp('');
    setQuery('');
    load(true);
  }, [load]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (ev && ev.deviceId === device._id && ev.type === 'device.notifications') {
      if (Array.isArray(ev.notifications) && ev.notifications.length) {
        setRows((prev) => {
          const seen = new Set(prev.map((r) => r._id));
          const fresh = ev.notifications.filter((r) => !seen.has(r._id));
          return [...fresh, ...prev].sort((a, b) => new Date(b.postedAt) - new Date(a.postedAt));
        });
      } else {
        load(false);
      }
    }
  }, [liveEvent?.seq, device._id, load]);

  const apps = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.packageName)) map.set(r.packageName, r.appName || r.packageName);
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (app && r.packageName !== app) return false;
      if (!q) return true;
      return `${r.title || ''} ${r.text || ''} ${r.appName || ''}`.toLowerCase().includes(q);
    });
  }, [rows, app, query]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="bell" size={15} /> {rows.length} notifications</span>
          {loading && <span className="muted">Refreshing…</span>}
        </div>
        <div className="toolbar-actions">
          <select className="form-input compact" value={app} onChange={(e) => setApp(e.target.value)}>
            <option value="">All apps</option>
            {apps.map(([pkg, name]) => <option key={pkg} value={pkg}>{name}</option>)}
          </select>
          <input
            className="form-input compact"
            placeholder="Search notifications"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button className="btn btn-sm" onClick={() => load(false)}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}
      {loading && rows.length === 0 && <div className="loading-row"><span className="spinner" /> Loading notifications…</div>}

      {!loading && rows.length === 0 && !error && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="bell" size={30} /></div>
          <h3>No phone notifications yet</h3>
          <p>On the phone, open Family Locator, allow notification access, and keep tracking on. New phone notifications will appear here.</p>
        </div>
      )}

      {!loading && rows.length > 0 && filtered.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="bell" size={30} /></div>
          <h3>No matching notifications</h3>
          <p>Try another app or clear the search text.</p>
        </div>
      )}

      <div className="notif-list">
        {filtered.map((r) => (
          <div key={r._id} className="notif-card card">
            <div className="notif-icon"><Icon name="bell" size={18} /></div>
            <div className="notif-body">
              <div className="notif-head">
                <strong>{r.title || r.appName || 'Notification'}</strong>
                <span className="pill">{r.appName || r.packageName}</span>
                <span className="notif-time">{formatDate(r.postedAt)}</span>
              </div>
              {r.text && <p>{r.text}</p>}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
