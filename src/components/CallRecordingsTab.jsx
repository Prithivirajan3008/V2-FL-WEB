import { useEffect, useState, useRef } from 'react';
import client from '../api/client';

export default function CallRecordingsTab({ device }) {
  const [rows, setRows] = useState([]);
  const [playingId, setPlayingId] = useState(null);
  const audioRef = useRef(null);
  const audioUrlRef = useRef(null);

  useEffect(() => {
    client
      .get(`/api/devices/call-recordings/${device._id}`)
      .then(({ data }) => setRows(data.rows))
      .catch(() => setRows([]));
  }, [device._id]);

  useEffect(() => {
    return () => {
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
    };
  }, []);

  async function play(rec) {
    if (playingId === rec._id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    try {
      const { data } = await client.get(`/api/devices/call-recordings/file/${rec._id}`, {
        responseType: 'blob',
      });
      if (audioUrlRef.current) URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = URL.createObjectURL(data);
      if (audioRef.current) {
        audioRef.current.src = audioUrlRef.current;
        audioRef.current.play().catch(() => {});
      }
      setPlayingId(rec._id);
    } catch {
      setPlayingId(null);
    }
  }

  async function download(rec) {
    try {
      const { data } = await client.get(`/api/devices/call-recordings/file/${rec._id}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = rec.filename || 'recording';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {}
  }

  return (
    <div>
      <audio ref={audioRef} onEnded={() => setPlayingId(null)} style={{ display: 'none' }} />
      {rows.length === 0 && <p>No call recordings yet.</p>}
      {rows.map((r) => (
        <div key={r._id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <strong>{r.number || 'Unknown number'}</strong>
            <div style={{ color: '#94a3b8', fontSize: 12 }}>
              {new Date(r.recordedAt).toLocaleString()} • {Math.round((r.sizeBytes || 0) / 1024)} KB
            </div>
          </div>
          <div>
            <button className="btn-primary" onClick={() => play(r)}>
              {playingId === r._id ? 'Pause' : 'Play'}
            </button>
            <button
              className="btn-primary"
              style={{ marginLeft: 8 }}
              onClick={() => download(r)}
            >
              Download
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
