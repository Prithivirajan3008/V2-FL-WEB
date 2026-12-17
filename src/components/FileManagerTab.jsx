import { useEffect, useState } from 'react';
import client, { API_BASE } from '../api/client';

export default function FileManagerTab({ device }) {
  const [path, setPath] = useState('/storage/emulated/0');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busyPath, setBusyPath] = useState(null);

  async function load(p) {
    setLoading(true);
    setError('');
    try {
      const { data } = await client.post(`/api/devices/fs/${device._id}/list`, { path: p });
      if (data.ok) {
        setItems(data.items);
        setPath(data.path);
      } else {
        setError(data.error || 'Failed to list');
      }
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load('/storage/emulated/0');
  }, [device._id]);

  async function download(item) {
    setBusyPath(item.path);
    try {
      const { data } = await client.get(
        `/api/devices/fs/${device._id}/download?path=${encodeURIComponent(item.path)}`
      );
      if (data.ok && data.uploadTicket) {
        window.open(`${API_BASE}/api/devices/fs/download-result/${data.uploadTicket}`, '_blank');
      }
    } catch (e) {
      alert(e.response?.data?.error || e.message);
    } finally {
      setBusyPath(null);
    }
  }

  function parent() {
    if (path === '/' || path === '') return;
    const idx = path.lastIndexOf('/');
    load(idx <= 0 ? '/' : path.slice(0, idx));
  }

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input className="form-input" value={path} onChange={(e) => setPath(e.target.value)} />
        <button className="btn-primary" onClick={() => load(path)}>Go</button>
        <button className="btn-primary" onClick={parent}>Up</button>
      </div>
      {loading && <p>Loading…</p>}
      {error && <p style={{ color: '#f87171' }}>{error}</p>}
      <table className="data-table">
        <thead>
          <tr><th>Name</th><th>Type</th><th>Size</th><th>Modified</th><th></th></tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.path}>
              <td>{i.name}</td>
              <td>{i.isDir ? 'dir' : 'file'}</td>
              <td>{i.isDir ? '' : `${Math.round(i.size / 1024)} KB`}</td>
              <td>{i.modified ? new Date(i.modified).toLocaleString() : ''}</td>
              <td>
                {i.isDir ? (
                  <button className="btn-primary" onClick={() => load(i.path)}>Open</button>
                ) : (
                  <button className="btn-primary" disabled={busyPath === i.path} onClick={() => download(i)}>
                    {busyPath === i.path ? 'Fetching…' : 'Download'}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}