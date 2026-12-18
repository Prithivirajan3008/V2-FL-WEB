import { useCallback, useEffect, useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { usePlayer } from '../context/PlayerContext';
import { fetchBlob, formatBytes, formatDate, saveBlob } from '../lib/media';

export default function CallRecordingsTab({ device, liveEvent }) {
  const { current, playing, toggle, playList } = usePlayer();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [liveCall, setLiveCall] = useState(null);

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await client.get(`/api/devices/call-recordings/${device._id}`);
      setRows(data.rows || []);
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Could not load recordings');
    } finally {
      setLoading(false);
    }
  }, [device._id]);

  useEffect(() => {
    setRows([]);
    setLoading(true);
    setLiveCall(null);
    load();
  }, [load]);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id) return;
    if (ev.type === 'device.callRecording' && ev.recording) {
      setRows((prev) => [ev.recording, ...prev.filter((r) => r._id !== ev.recording._id)]);
    } else if (ev.type === 'call.state') {
      setLiveCall(ev.state === 'idle' ? null : ev);
    }
  }, [liveEvent?.seq, device._id]);

  async function playRec(rec) {
    const id = `rec_${rec._id}`;
    if (current?.id === id) {
      toggle();
      return;
    }
    setBusyId(rec._id);
    setError('');
    try {
      const blob = await fetchBlob(`/api/devices/call-recordings/file/${rec._id}`);
      const url = URL.createObjectURL(blob);
      playList([{
        id,
        title: rec.number || 'Unknown number',
        subtitle: `${formatDate(rec.recordedAt)} • ${formatBytes(rec.sizeBytes)}`,
        url,
        filename: rec.filename || 'call-recording.wav',
      }], 0);
    } catch (e) {
      setError(e.message || 'Could not play this recording');
    } finally {
      setBusyId(null);
    }
  }

  async function download(rec) {
    try {
      const blob = await fetchBlob(`/api/devices/call-recordings/file/${rec._id}`);
      saveBlob(blob, rec.filename || 'call-recording.wav');
    } catch (e) {
      setError(e.message || 'Download failed');
    }
  }

  return (
    <div>
      {liveCall && (
        <div className="banner live">
          <span className="pulse-dot" />
          <div>
            <strong>{liveCall.state === 'ringing' ? 'Incoming call' : 'Call in progress'}</strong>
            <span>{liveCall.number ? ` • ${liveCall.number}` : ''} — live audio is on the Live audio page.</span>
          </div>
        </div>
      )}

      <div className="toolbar">
        <div className="toolbar-info">
          <span className="count-pill"><Icon name="music" size={15} /> {rows.length} recordings</span>
        </div>
        <button className="btn btn-sm" onClick={load}><Icon name="refresh" size={16} /> Refresh</button>
      </div>

      {error && <div className="banner error">{error}</div>}
      {loading && <div className="loading-row"><span className="spinner" /> Loading recordings…</div>}

      {!loading && rows.length === 0 && (
        <div className="empty-state">
          <div className="empty-icon"><Icon name="phone" size={30} /></div>
          <h3>No call recordings yet</h3>
          <p>Incoming and outgoing calls are recorded on the phone and uploaded here.</p>
        </div>
      )}

      <div className="rec-list">
        {rows.map((r) => {
          const isCurrent = current?.id === `rec_${r._id}`;
          const isPlaying = isCurrent && playing;
          return (
            <div key={r._id} className={`rec-card card ${isCurrent ? 'playing' : ''}`}>
              <button className="rec-play" onClick={() => playRec(r)} disabled={busyId === r._id} title={isPlaying ? 'Pause' : 'Play'}>
                {busyId === r._id ? <span className="spinner" /> : <Icon name={isPlaying ? 'pause' : 'play'} size={20} />}
              </button>
              <div className="rec-meta">
                <strong>{r.number || 'Unknown number'}</strong>
                <span>{formatDate(r.recordedAt)} • {formatBytes(r.sizeBytes)}</span>
              </div>
              {isCurrent && <span className="pill live-pill">{isPlaying ? 'Playing' : 'Paused'}</span>}
              <div className="row-actions">
                <button className="btn btn-sm" onClick={() => playRec(r)} disabled={busyId === r._id}>
                  <Icon name={isPlaying ? 'pause' : 'play'} size={15} /> {isPlaying ? 'Pause' : 'Play'}
                </button>
                <button className="icon-btn" title="Download" onClick={() => download(r)}><Icon name="download" size={17} /></button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
