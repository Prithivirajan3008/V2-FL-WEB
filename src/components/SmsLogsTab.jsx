import { useEffect, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { formatDate } from '../lib/media';

export default function SmsLogsTab({ device, liveEvent }) {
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
      const { data } = await client.get(`/api/devices/sms-logs/${device._id}?${q}`);
      setRows(data.rows || []);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load SMS');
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
    if (ev && ev.deviceId === device._id && ev.type === 'device.smsLogs') load(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveEvent?.seq]);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="message" size={15} /> {rows.length} messages</span>
          {loading && <span className="muted">Refreshing…</span>}
        </div>
        <div className="toolbar-actions">
          <select className="form-input compact" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">All messages</option>
            <option value="inbox">Inbox</option>
            <option value="sent">Sent</option>
          </select>
          <button className="btn btn-sm" onClick={() => load(false)}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>
      {error && <div className="banner error">{error}</div>}
      {loading && rows.length === 0 && <div className="loading-row"><span className="spinner" /> Loading SMS…</div>}
      {!loading && rows.length === 0 && !error && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="message" size={30} /></div>
          <h3>No SMS synced yet</h3>
          <p>Text messages from the phone appear here after the next sync.</p>
        </div>
      )}
      <div className="sms-list">
        {rows.map((r) => (
          <div key={r._id} className={`sms-card card ${r.kind === 'sent' ? 'sent' : 'inbox'}`}>
            <div className="sms-head">
              <span className="sms-avatar"><Icon name="message" size={17} /></span>
              <strong>{r.address}</strong>
              <span className={`pill ${r.kind === 'sent' ? 'pill-outgoing' : 'pill-incoming'}`}>{r.kind}</span>
              <span className="sms-time">{formatDate(r.capturedAt)}</span>
            </div>
            <p>{r.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
