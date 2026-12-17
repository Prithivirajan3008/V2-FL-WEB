import { useEffect, useState } from 'react';
import client from '../api/client';

export default function CallLogsTab({ device }) {
  const [rows, setRows] = useState([]);
  const [kind, setKind] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const q = new URLSearchParams({ limit: '200' });
    if (kind) q.set('kind', kind);
    client
      .get(`/api/devices/call-logs/${device._id}?${q}`)
      .then(({ data }) => setRows(data.rows))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, [device._id, kind]);

  return (
    <div>
      <div style={{ marginBottom: 12 }}>
        <select className="form-input" style={{ width: 200 }} value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">All calls</option>
          <option value="incoming">Incoming</option>
          <option value="outgoing">Outgoing</option>
          <option value="missed">Missed</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>
      {loading && <p>Loading call logs…</p>}
      {!loading && rows.length === 0 && <p>No call logs synced yet.</p>}
      {rows.length > 0 && (
        <table className="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Number</th>
              <th>Name</th>
              <th>Kind</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r._id}>
                <td>{new Date(r.capturedAt).toLocaleString()}</td>
                <td>{r.number}</td>
                <td>{r.cachedName || '—'}</td>
                <td>
                  <span className={`pill pill-${r.kind}`}>{r.kind}</span>
                </td>
                <td>{r.durationSeconds}s</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}