import { useCallback, useEffect, useRef, useState } from 'react';
import client, { wsBase } from '../api/client';
import Icon from './Icon';
import MediaViewer from './MediaViewer';
import { fetchBlob, formatBytes, formatDate } from '../lib/media';

function MediaThumb({ item, onOpen }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (item.kind !== 'image') return undefined;
    let objectUrl = null;
    let cancelled = false;
    fetchBlob(item.path)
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
  }, [item.kind, item.path]);

  return (
    <button className="media-tile camera-tile" onClick={onOpen} title={item.title}>
      {item.kind === 'image' && url ? (
        <img src={url} alt={item.title} loading="lazy" />
      ) : (
        <span className={`cam-thumb-placeholder ${item.kind}`}>
          <Icon name={item.kind === 'video' ? 'video' : 'camera'} size={30} />
          {failed && <small>Unavailable</small>}
        </span>
      )}
      <span className="media-tile-info">
        <span className="media-tile-name">{item.title}</span>
        <span className="media-tile-sub">{item.subtitle}</span>
      </span>
      {item.kind === 'video' && <span className="video-badge"><Icon name="play" size={13} /></span>}
    </button>
  );
}

export default function CameraTab({ device, liveEvent }) {
  const [streaming, setStreaming] = useState(false);
  const [recording, setRecording] = useState(false);
  const [facing, setFacing] = useState('back');
  const [frameUrl, setFrameUrl] = useState(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [photos, setPhotos] = useState([]);
  const [videos, setVideos] = useState([]);
  const [filter, setFilter] = useState('all');
  const [viewerIndex, setViewerIndex] = useState(null);
  const [busy, setBusy] = useState('');
  const wsRef = useRef(null);
  const facingRef = useRef('back');
  const frameUrlRef = useRef(null);

  const replaceFrame = useCallback((url) => {
    if (frameUrlRef.current) URL.revokeObjectURL(frameUrlRef.current);
    frameUrlRef.current = url;
    setFrameUrl(url);
  }, []);

  const applyState = useCallback((s) => {
    if (!s) return;
    if (typeof s.streaming === 'boolean') setStreaming(s.streaming);
    if (s.facing === 'front' || s.facing === 'back') {
      setFacing(s.facing);
      facingRef.current = s.facing;
    }
    if (typeof s.recording === 'boolean') setRecording(s.recording);
    if (s.error) setError(s.error);
    if (s.streaming === false) {
      replaceFrame(null);
      setStatus('idle');
    }
  }, [replaceFrame]);

  const loadMedia = useCallback(async () => {
    try {
      const [p, v] = await Promise.all([
        client.get(`/api/photos/${device._id}`, { params: { limit: 100 } }),
        client.get(`/api/devices/camera/media/${device._id}`),
      ]);
      setPhotos(p.data.photos || []);
      setVideos(v.data.rows || []);
    } catch {
      // gallery stays as-is
    }
  }, [device._id]);

  useEffect(() => {
    setPhotos([]);
    setVideos([]);
    setStreaming(false);
    setRecording(false);
    setFrameUrl(null);
    setError('');
    setStatus('connecting');
    facingRef.current = 'back';
    setFacing('back');
    loadMedia();
  }, [device._id, loadMedia]);

  // Camera livestream socket (receives JPEG frames from the phone).
  useEffect(() => {
    const token = localStorage.getItem('fl_token');
    if (!token) return undefined;
    let closed = false;
    let retry = null;
    let ws = null;

    function connect() {
      if (closed) return;
      ws = new WebSocket(`${wsBase()}/ws/camera?token=${encodeURIComponent(token)}&deviceId=${device._id}`);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;
      ws.onopen = () => setStatus('connected');
      ws.onmessage = (evt) => {
        if (typeof evt.data === 'string') {
          try { applyState(JSON.parse(evt.data)); } catch { /* ignore */ }
          return;
        }
        if (evt.data && evt.data.byteLength > 0) {
          const url = URL.createObjectURL(new Blob([evt.data], { type: 'image/jpeg' }));
          replaceFrame(url);
          setStreaming(true);
          setStatus('live');
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        if (!closed) {
          setStatus('reconnecting');
          retry = setTimeout(connect, 3000);
        }
      };
      ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
    }
    connect();
    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      try { ws?.close(); } catch { /* ignore */ }
      wsRef.current = null;
      replaceFrame(null);
    };
  }, [device._id, applyState, replaceFrame]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id) return;
    if (ev.type === 'camera.state') applyState(ev);
    else if (ev.type === 'device.photo' || ev.type === 'device.camera.media') {
      loadMedia();
    }
  }, [liveEvent?.seq, device._id, applyState, loadMedia]);

  async function command(type, extra = {}) {
    setBusy(type);
    setError('');
    try {
      const { data } = await client.post(`/api/devices/camera/${device._id}/command`, {
        type,
        facing: extra.facing || facingRef.current,
      });
      if (type === 'camera.capture') setTimeout(loadMedia, 1800);
      if (type === 'camera.record.stop') setTimeout(loadMedia, 2500);
      return data;
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Camera command failed');
      return null;
    } finally {
      setBusy('');
    }
  }

  function chooseFacing(next) {
    if (next === facingRef.current) return;
    facingRef.current = next;
    setFacing(next);
    if (streaming || recording) command('camera.stream.start', { facing: next });
  }

  function toggleLive() {
    if (streaming) command('camera.stream.stop');
    else command('camera.stream.start', { facing: facingRef.current });
  }

  function toggleRecord() {
    if (recording) command('camera.record.stop');
    else command('camera.record.start', { facing: facingRef.current });
  }

  const photoItems = photos.map((p) => ({
    key: `p_${p._id}`,
    kind: 'image',
    path: `/api/photos/file/${p.gridFsId}`,
    filename: p.filename,
    title: p.filename,
    subtitle: formatDate(p.takenAt),
  }));
  const videoItems = videos.map((v) => ({
    key: `v_${v._id}`,
    kind: 'video',
    path: `/api/devices/camera/file/${v._id}`,
    filename: v.filename,
    title: 'Camera video',
    subtitle: formatDate(v.recordedAt),
  }));
  const allItems = filter === 'photos' ? photoItems : filter === 'videos' ? videoItems : [...photoItems, ...videoItems];

  return (
    <div className="camera-page">
      <div className="camera-layout">
        <div className="camera-stage card">
          <div className="camera-viewport">
            {frameUrl ? (
              <img src={frameUrl} alt="Live camera" className="camera-frame" />
            ) : (
              <div className="camera-offline">
                <div className="camera-offline-icon"><Icon name={streaming ? 'camera' : 'eye'} size={38} /></div>
                <h3>{streaming ? 'Waiting for video frames…' : 'Live camera is off'}</h3>
                <p>Start live view to see the front or back camera of {device.label}.</p>
              </div>
            )}
            <div className="camera-badges">
              {streaming && <span className="cam-badge live"><span className="pulse-dot" /> LIVE</span>}
              {recording && <span className="cam-badge rec"><span className="rec-dot" /> REC</span>}
              <span className="cam-badge facing">{facing === 'front' ? 'Front camera' : 'Back camera'}</span>
            </div>
          </div>

          <div className="camera-controls">
            <div className="segmented dark">
              <button className={facing === 'back' ? 'active' : ''} onClick={() => chooseFacing('back')}>
                <Icon name="camera" size={16} /> Back
              </button>
              <button className={facing === 'front' ? 'active' : ''} onClick={() => chooseFacing('front')}>
                <Icon name="switch" size={16} /> Front
              </button>
            </div>
            <div className="camera-actions">
              <button className={`btn ${streaming ? 'btn-danger' : 'btn-primary'}`} disabled={!!busy} onClick={toggleLive}>
                {busy === 'camera.stream.start' || busy === 'camera.stream.stop'
                  ? <span className="spinner" />
                  : <Icon name={streaming ? 'stop' : 'eye'} size={16} />}
                {streaming ? 'Stop live' : 'Start live view'}
              </button>
              <button className="btn" disabled={!!busy || recording} onClick={() => command('camera.capture')}>
                {busy === 'camera.capture' ? <span className="spinner" /> : <Icon name="camera" size={16} />} Take photo
              </button>
              <button className={`btn ${recording ? 'btn-danger' : ''}`} disabled={!!busy} onClick={toggleRecord}>
                {busy === 'camera.record.start' || busy === 'camera.record.stop'
                  ? <span className="spinner" />
                  : <Icon name={recording ? 'stop' : 'video'} size={16} />}
                {recording ? 'Stop recording' : 'Record video'}
              </button>
            </div>
          </div>
          <div className="camera-foot">
            <span className={`live-dot ${streaming ? 'on' : ''}`} />
            <span>
              {status === 'reconnecting' ? 'Reconnecting to live channel…'
                : streaming ? 'Live stream connected'
                : 'Live channel ready — camera is idle'}
            </span>
          </div>
        </div>

        <div className="camera-tips card">
          <h3><Icon name="info" size={18} /> How camera control works</h3>
          <ul>
            <li>Keep tracking ON in the phone app and allow the Camera permission.</li>
            <li>Commands travel over the live socket; queued commands run on the next heartbeat.</li>
            <li>Photos are saved to the Photos gallery. Videos appear below.</li>
            <li>Stop video recording before switching between front and back camera.</li>
          </ul>
        </div>
      </div>

      {error && <div className="banner error">{error}</div>}

      <div className="toolbar" style={{ marginTop: 18 }}>
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="camera" size={15} /> {photos.length} photos</span>
          <span className="count-pill"><Icon name="video" size={15} /> {videos.length} videos</span>
        </div>
        <div className="toolbar-actions">
          <div className="segmented">
            <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>All</button>
            <button className={filter === 'photos' ? 'active' : ''} onClick={() => setFilter('photos')}>Photos</button>
            <button className={filter === 'videos' ? 'active' : ''} onClick={() => setFilter('videos')}>Videos</button>
          </div>
          <button className="btn btn-sm" onClick={loadMedia}><Icon name="refresh" size={16} /> Refresh</button>
        </div>
      </div>

      {allItems.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="camera" size={30} /></div>
          <h3>No camera media yet</h3>
          <p>Use Take photo or Record video to capture from the phone camera.</p>
        </div>
      ) : (
        <div className="media-grid">
          {allItems.map((it, i) => (
            <MediaThumb key={it.key} item={it} onOpen={() => setViewerIndex(i)} />
          ))}
        </div>
      )}

      <MediaViewer items={allItems} index={viewerIndex} onIndex={setViewerIndex} onClose={() => setViewerIndex(null)} />
    </div>
  );
}
