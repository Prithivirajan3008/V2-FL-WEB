import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import client from '../api/client';

export default function AppUsageTab({ device }) {
  const [rows, setRows] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));

  useEffect(() => {
    client.get(`/api/app-usage/${device._id}?date=${date}`).then(({ data }) => setRows(data.rows));
  }, [device._id, date]);

  const totalMinutes = rows.reduce((sum, r) => sum + r.foregroundMinutes, 0);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <input type="date" className="form-input" style={{ width: 200 }} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <p style={{ color: '#94a3b8' }}>
        Total screen time: {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
      </p>
      {rows.length === 0 ? (
        <p>No usage data for this date.</p>
      ) : (
        <div style={{ height: 400 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ left: 40 }}>
              <XAxis type="number" stroke="#94a3b8" />
              <YAxis dataKey="appName" type="category" width={120} stroke="#94a3b8" />
              <Tooltip formatter={(v) => `${v} min`} contentStyle={{ background: '#111827', border: '1px solid #334155' }} />
              <Bar dataKey="foregroundMinutes" fill="#38bdf8" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
