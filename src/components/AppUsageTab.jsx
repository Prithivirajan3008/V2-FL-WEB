import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import client from '../api/client';
import Icon from './Icon';

export default function AppUsageTab({ device, liveEvent }) {
  const [rows, setRows] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const { data } = await client.get(`/api/app-usage/${device._id}?date=${date}`);
      setRows(data.rows || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [device._id, date]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (ev && ev.deviceId === device._id && ev.type === 'device.appUsage' && ev.date === date) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveEvent?.seq]);

  const totalMinutes = rows.reduce((sum, r) => sum + (r.foregroundMinutes || 0), 0);
  const top = [...rows].sort((a, b) => (b.foregroundMinutes || 0) - (a.foregroundMinutes || 0)).slice(0, 5);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="chart" size={15} /> Screen time {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m</span>
        </div>
        <div className="toolbar-actions">
          <input type="date" className="form-input compact" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>

      {loading && <div className="loading-row"><span className="spinner" /> Loading app usage…</div>}
      {!loading && rows.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="chart" size={30} /></div>
          <h3>No usage data for this date</h3>
          <p>Usage stats need the Usage Access permission on the phone and a completed sync cycle.</p>
        </div>
      )}

      {rows.length > 0 && (
        <>
          <div className="usage-top">
            {top.map((r) => (
              <div key={r.packageName} className="card usage-top-card">
                <span className="usage-rank">{top.indexOf(r) + 1}</span>
                <div>
                  <strong>{r.appName}</strong>
                  <span>{r.foregroundMinutes} min</span>
                </div>
              </div>
            ))}
          </div>
          <div className="card" style={{ height: 430 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ left: 20, right: 28, top: 10, bottom: 10 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.12)" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" tickLine={false} axisLine={false} />
                <YAxis dataKey="appName" type="category" width={130} stroke="#cbd5e1" tickLine={false} axisLine={false} />
                <Tooltip
                  formatter={(v) => [`${v} min`, 'Screen time']}
                  contentStyle={{ background: '#111a33', border: '1px solid #26345a', borderRadius: 12, color: '#e2e8f0' }}
                  cursor={{ fill: 'rgba(99,102,241,0.08)' }}
                />
                <Bar dataKey="foregroundMinutes" fill="#6366f1" radius={[0, 8, 8, 0]} barSize={18} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
