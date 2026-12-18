import { useCallback, useEffect, useRef, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import MediaViewer from './MediaViewer';
import { usePlayer } from '../context/PlayerContext';
import { fetchPhoneFile, fileKind, formatBytes, formatDate, saveBlob } from '../lib/media';

function iconFor(item) {
  if (item.isDir) return 'folder';
  const k = fileKind(item.name);
  if (k === 'image') return 'image';
  if (k === 'video') return 'video';
  if (k === 'audio') return 'music';
  return 'file';
}

function progressLabel(p) {
  if (!p) return '';
  if (p.phase === 'phone') {
    if (p.total > 0) return `Phone ${Math.round((p.loaded / p.total) * 100)}%`;
    return p.loaded ? `Phone ${formatBytes(p.loaded)}` : 'Contacting phone…';
  }
  if (p.phase === 'download') {
    if (p.total > 0) return `${Math.round((p.loaded / p.total) * 100)}%`;
    return `Loading ${formatBytes(p.loaded)}`;
  }
  return 'Starting…';
}

export default function FileManagerTab({ device }) {
  const { playList, current, toggle } = usePlayer();
  const [path, setPath] = useState('/storage/emulated/0');
  const [pathInput, setPathInput] = useState('/storage/emulated/0');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState({});
  const [view, setView] = useState('list');
  const [previewItems, setPreviewItems] = useState([]);
  const [previewIndex, setPreviewIndex] = useState(null);
  const reqRef = useRef(0);

  const load = useCallback(async (p) => {
    const reqId = ++reqRef.current;
    setLoading(true);
    setError('');
    try {
      const { data } = await client.post(`/api/devices/fs/${device._id}/list`, { path: p });
      if (reqId !== reqRef.current) return;
      if (data.ok) {
        setItems(data.items || []);
        setPath(data.path || p);
        setPathInput(data.path || p);
      } else {
        setError(data.error || 'Could not list this folder');
      }
    } catch (e) {
      if (reqId === reqRef.current) setError(e.response?.data?.error || e.message || 'Could not list this folder');
    } finally {
      if (reqId === reqRef.current) setLoading(false);
    }
  }, [device._id]);

  useEffect(() => {
    setItems([]);
    setBusy({});
    setPreviewIndex(null);
    load('/storage/emulated/0');
  }, [load]);

  function closePreview() {
    for (const it of previewItems) {
      if (it.url?.startsWith('blob:')) URL.revokeObjectURL(it.url);
    }
    setPreviewIndex(null);
    setPreviewItems([]);
  }

  async function transfer(item, save) {
    const key = item.path;
    // Tapping the audio file that is already loaded just pauses or resumes it.
    if (!save && fileKind(item.name) === 'audio' && current?.id === `file_${key}`) {
      toggle();
      return;
    }
    setBusy((prev) => ({ ...prev, [key]: { phase: 'start', loaded: 0, total: 0 } }));
    setError('');
    try {
      const { blob, filename } = await fetchPhoneFile(device._id, item.path, (p) => {
        setBusy((prev) => ({ ...prev, [key]: p }));
      });
      if (save || fileKind(filename) === 'other' || fileKind(filename) === 'doc') {
        saveBlob(blob, filename);
        return;
      }
      const kind = fileKind(filename);
      if (kind === 'audio') {
        const id = `file_${key}`;
        const url = URL.createObjectURL(blob);
        playList([{ id, title: filename, subtitle: `${formatBytes(blob.size)} • Phone file`, url, filename }], 0);
      } else if (kind === 'image' || kind === 'video') {
        const url = URL.createObjectURL(blob);
        setPreviewItems([{
          key,
          kind,
          url,
          blob,
          path: item.path,
          filename,
          title: filename,
          subtitle: formatDate(item.modified),
        }]);
        setPreviewIndex(0);
      }
    } catch (e) {
      setError(e.message || 'File transfer failed');
    } finally {
      setBusy((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  }

  function openItem(item) {
    if (item.isDir) load(item.path);
    else transfer(item, false);
  }

  function parent() {
    if (!path || path === '/') return;
    const idx = path.lastIndexOf('/');
    load(idx <= 0 ? '/' : path.slice(0, idx));
  }

  const crumbs = path.split('/').filter(Boolean);

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="folder" size={15} /> {items.length} items</span>
          {loading && <span className="muted">Reading phone…</span>}
        </div>
        <div className="toolbar-actions">
          <div className="segmented">
            <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')}><Icon name="list" size={16} /> List</button>
            <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')}><Icon name="grid" size={16} /> Grid</button>
          </div>
          <button className="btn btn-sm" onClick={() => load(path)}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>

      <div className="file-nav card">
        <button className="btn btn-sm" onClick={parent} disabled={path === '/'}><Icon name="left" size={15} /> Up</button>
        <div className="crumbs">
          {crumbs.map((c, i) => (
            <span key={`${c}-${i}`} className="crumb-wrap">
              {i > 0 && <span className="crumb-sep">/</span>}
              <button
                className="crumb"
                onClick={() => load('/' + crumbs.slice(0, i + 1).join('/'))}
              >
                {c}
              </button>
            </span>
          ))}
        </div>
        <form className="path-form" onSubmit={(e) => { e.preventDefault(); load(pathInput); }}>
          <input className="form-input" value={pathInput} onChange={(e) => setPathInput(e.target.value)} placeholder="/storage/emulated/0" />
          <button className="btn btn-sm" type="submit">Go</button>
        </form>
      </div>

      {error && <div className="banner error">{error}</div>}

      {!loading && items.length === 0 && !error && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="folder" size={30} /></div>
          <h3>This folder is empty</h3>
          <p>Go up or enter another folder path.</p>
        </div>
      )}

      {view === 'list' && items.length > 0 && (
        <div className="file-list card flush">
          {items.map((i) => {
            const p = busy[i.path];
            const isAudioCurrent = current?.id === `file_${i.path}`;
            return (
              <div key={i.path} className={`file-row ${p ? 'busy' : ''}`}>
                <button className="file-icon" onClick={() => openItem(i)} title={i.name}>
                  <Icon name={iconFor(i)} size={20} />
                </button>
                <button className="file-main" onClick={() => openItem(i)}>
                  <strong>{i.name}</strong>
                  <span>
                    {i.isDir ? 'Folder' : formatBytes(i.size)} • {formatDate(i.modified)}
                  </span>
                </button>
                {p && (
                  <span className="transfer-pill"><span className="spinner" /> {progressLabel(p)}</span>
                )}
                <div className="row-actions">
                  {i.isDir ? (
                    <button className="btn btn-sm" onClick={() => load(i.path)}><Icon name="folder" size={15} /> Open</button>
                  ) : (
                    <>
                      <button className="btn btn-sm" disabled={!!p} onClick={() => transfer(i, false)}>
                        <Icon name={isAudioCurrent ? 'pause' : (fileKind(i.name) === 'audio' ? 'play' : 'eye')} size={15} />
                        {isAudioCurrent ? 'Pause' : (['image', 'video', 'audio'].includes(fileKind(i.name)) ? 'Open' : 'Fetch')}
                      </button>
                      <button className="icon-btn" disabled={!!p} title="Download" onClick={() => transfer(i, true)}>
                        <Icon name="download" size={17} />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {view === 'grid' && items.length > 0 && (
        <div className="file-grid">
          {items.map((i) => {
            const p = busy[i.path];
            return (
              <div key={i.path} className={`file-tile card ${p ? 'busy' : ''}`}>
                <button className="file-tile-main" onClick={() => openItem(i)}>
                  <span className={`file-tile-icon kind-${i.isDir ? 'folder' : fileKind(i.name)}`}>
                    <Icon name={iconFor(i)} size={34} />
                  </span>
                  <strong>{i.name}</strong>
                  <span>{i.isDir ? 'Folder' : formatBytes(i.size)}</span>
                </button>
                {p && <span className="transfer-pill"><span className="spinner" /> {progressLabel(p)}</span>}
                {!i.isDir && (
                  <button className="btn btn-sm file-tile-dl" disabled={!!p} onClick={() => transfer(i, true)}>
                    <Icon name="download" size={15} /> Download
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <MediaViewer items={previewItems} index={previewIndex} onIndex={setPreviewIndex} onClose={closePreview} />
    </div>
  );
}
