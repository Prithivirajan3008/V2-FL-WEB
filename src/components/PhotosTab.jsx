import { useCallback, useEffect, useRef, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import MediaViewer from './MediaViewer';
import { fetchBlob, formatBytes, formatDate, saveBlob } from '../lib/media';

const PAGE_SIZE = 48;

function PhotoThumb({ photo, onClick, layout }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl = null;
    let cancelled = false;
    setFailed(false);
    setUrl(null);
    fetchBlob(`/api/photos/file/${photo.gridFsId}`)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [photo.gridFsId]);

  if (layout === 'list') {
    return (
      <button className="media-list-thumb" onClick={onClick} title={photo.filename}>
        {url ? <img src={url} alt={photo.filename} /> : <span className="thumb-empty"><Icon name={failed ? 'image' : 'camera'} size={18} /></span>}
      </button>
    );
  }

  return (
    <button className="media-tile" onClick={onClick} title={photo.filename}>
      {url ? <img src={url} alt={photo.filename} loading="lazy" /> : (
        <span className="thumb-empty"><Icon name={failed ? 'image' : 'camera'} size={26} /></span>
      )}
      <span className="media-tile-info">
        <span className="media-tile-name">{photo.filename}</span>
        <span className="media-tile-sub">{formatBytes(photo.sizeBytes)}</span>
      </span>
    </button>
  );
}

export default function PhotosTab({ device, liveEvent }) {
  const [photos, setPhotos] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState('grid');
  const [viewerIndex, setViewerIndex] = useState(null);
  const reqRef = useRef(0);

  const load = useCallback(async (p, replace) => {
    const reqId = ++reqRef.current;
    if (replace) setLoading(true); else setLoadingMore(true);
    setError('');
    try {
      const { data } = await client.get(`/api/photos/${device._id}`, {
        params: { page: p, limit: PAGE_SIZE },
      });
      if (reqId !== reqRef.current) return;
      const rows = data.photos || [];
      setPhotos((prev) => {
        if (replace) return rows;
        const seen = new Set(prev.map((x) => x._id));
        return [...prev, ...rows.filter((x) => !seen.has(x._id))];
      });
      setHasMore(!!data.hasMore);
      setPage(p);
    } catch (e) {
      if (reqId === reqRef.current) setError(e.response?.data?.error || e.message || 'Could not load photos');
    } finally {
      if (reqId === reqRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [device._id]);

  useEffect(() => {
    setPhotos([]);
    setPage(1);
    setHasMore(false);
    setViewerIndex(null);
    load(1, true);
  }, [device._id, load]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id) return;
    if (ev.type === 'device.photo' && ev.photo) {
      setPhotos((prev) => [ev.photo, ...prev.filter((p) => p._id !== ev.photo._id)]);
    }
  }, [liveEvent?.seq, device._id]);

  const items = photos.map((p) => ({
    key: p._id,
    kind: 'image',
    path: `/api/photos/file/${p.gridFsId}`,
    filename: p.filename,
    title: p.filename,
    subtitle: formatDate(p.takenAt),
  }));

  async function download(photo) {
    try {
      const blob = await fetchBlob(`/api/photos/file/${photo.gridFsId}`);
      saveBlob(blob, photo.filename || 'photo.jpg');
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div>
      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="image" size={15} /> {photos.length} photos</span>
          {loading && <span className="muted">Refreshing…</span>}
        </div>
        <div className="toolbar-actions">
          <div className="segmented">
            <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} title="Grid view"><Icon name="grid" size={16} /> Grid</button>
            <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} title="List view"><Icon name="list" size={16} /> List</button>
          </div>
          <button className="btn btn-sm" onClick={() => load(1, true)}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      {!loading && photos.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="image" size={30} /></div>
          <h3>No backed-up photos yet</h3>
          <p>Photos from the phone gallery will appear here as they upload.</p>
        </div>
      )}

      {view === 'grid' && photos.length > 0 && (
        <div className="media-grid">
          {photos.map((p, i) => (
            <PhotoThumb key={p._id} photo={p} layout="grid" onClick={() => setViewerIndex(i)} />
          ))}
        </div>
      )}

      {view === 'list' && photos.length > 0 && (
        <div className="media-list card flush">
          {photos.map((p, i) => (
            <div key={p._id} className="media-list-row">
              <PhotoThumb photo={p} layout="list" onClick={() => setViewerIndex(i)} />
              <button className="media-list-main" onClick={() => setViewerIndex(i)}>
                <strong>{p.filename}</strong>
                <span>{formatDate(p.takenAt)} • {formatBytes(p.sizeBytes)}</span>
              </button>
              <div className="row-actions">
                <button className="icon-btn" title="Open" onClick={() => setViewerIndex(i)}><Icon name="eye" size={17} /></button>
                <button className="icon-btn" title="Download" onClick={() => download(p)}><Icon name="download" size={17} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="load-more-wrap">
          <button className="btn btn-primary" disabled={loadingMore} onClick={() => load(page + 1, false)}>
            {loadingMore ? <><span className="spinner" /> Loading…</> : <>Load more photos <Icon name="down" size={16} /></>}
          </button>
        </div>
      )}

      <MediaViewer
        items={items}
        index={viewerIndex}
        onIndex={setViewerIndex}
        onClose={() => setViewerIndex(null)}
      />
    </div>
  );
}
