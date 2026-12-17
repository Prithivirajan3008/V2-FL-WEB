import { useEffect, useState } from 'react';
import client from '../api/client';

export default function SmsLogsTab({ device }) {
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams({ limit: '200' });
    if (kind) q.set('kind', kind);
    client
      .get(`/api/devices/sms-logs/${device._id}?${q}`)
      .then(({ data }) => setRows(data.rows))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [device._id, kind]);

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <select className="form-input" style={{ width: 200 }} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All messages</option>
          <option value="inbox">Inbox</option>
          <option value="sent">Sent</option>
        </select>
      </div>
      {loading && <p>Loading SMS…</p>}
      {!loading && rows.length === 0 && <p>No SMS synced yet.</p>}
      {rows.map((r) => (
        <div key={r._id} className="card" style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
            <strong>{r.address}</strong>
            <span style={{ color: '#94a3b8', fontSize: 12 }}>
              {r.kind} • {new Date(r.capturedAt).toLocaleString()}
            </span>
          </div>
          <div style={{ whiteSpace: 'pre-wrap' }}>{r.body}</div>
        </div>
      ))}
    </div>
  );
}