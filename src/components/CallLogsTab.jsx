import { useEffect, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { formatDate } from '../lib/media';

export default function CallLogsTab({ device, liveEvent }) {
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(showLoader = true) {
    if (showLoader) setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ limit: '200' });
      if (kind) q.set('kind', kind);
      const { data } = await client.get(`/api/devices/call-logs/${device._id}?${q}`);
      setRows(data.rows || []);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load call logs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setRows([]);
    load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device._id, kind]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (ev && ev.deviceId === device._id && ev.type === 'device.callLogs') load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveEvent?.seq]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="phone" size={15} /> {rows.length} calls</span>
          {loading && <span className="muted">Refreshing…</span>}
        </div>
        <div className="toolbar-actions">
          <select className="form-input compact" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All calls</option>
            <option value="incoming">Incoming</option>
            <option value="outgoing">Outgoing</option>
            <option value="missed">Missed</option>
            <option value="rejected">Rejected</option>
          </select>
          <button className="btn btn-sm" onClick={() => load(false)}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>
      {error && <div className="banner error">{error}</div>}
      {loading && rows.length === 0 && <div className="loading-row"><span className="spinner" /> Loading call logs…</div>}
      {!loading && rows.length === 0 && !error && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="phone" size={30} /></div>
          <h3>No call logs synced yet</h3>
          <p>Call history from the phone appears here after the next sync.</p>
        </div>
      )}
      {rows.length > 0 && (
        <div className="card flush table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Time</th><th>Number</th><th>Name</th><th>Kind</th><th>Duration</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id}>
                  <td>{formatDate(r.capturedAt)}</td>
                  <td><strong>{r.number}</strong></td>
                  <td>{r.cachedName || '—'}</td>
                  <td><span className={`pill pill-${r.kind}`}>{r.kind}</span></td>
                  <td>{r.durationSeconds}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
