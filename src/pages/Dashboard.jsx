import { useCallback, useEffect, useRef, useState } from 'react';
import client, { wsBase } from '../api/client';
import DeviceSidebar from '../components/DeviceSidebar';
import Icon from '../components/Icon';
import LocationTab from '../components/LocationTab';
import PhotosTab from '../components/PhotosTab';
import AppUsageTab from '../components/AppUsageTab';
import AlertsTab from '../components/AlertsTab';
import CallLogsTab from '../components/CallLogsTab';
import SmsLogsTab from '../components/SmsLogsTab';
import NotificationsTab from '../components/NotificationsTab';
import CallRecordingsTab from '../components/CallRecordingsTab';
import LiveMicTab from '../components/LiveMicTab';
import FileManagerTab from '../components/FileManagerTab';
import CameraTab from '../components/CameraTab';
import { useAuth } from '../context/AuthContext';
import { TAB_META } from '../nav';
import { isOnline, timeAgo } from '../lib/media';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [devices, setDevices] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [tab, setTab] = useState('location');
  const [menuOpen, setMenuOpen] = useState(false);
  const [live, setLive] = useState({ connected: false, event: null, seq: 0 });
  const [loadError, setLoadError] = useState('');
  const selectedRef = useRef(null);

  const selected = devices.find((d) => d._id === selectedId) || null;
  selectedRef.current = selected;

  const loadDevices = useCallback(async () => {
    try {
      const { data } = await client.get('/api/devices');
      const list = data.devices || [];
      setDevices(list);
      setSelectedId((prev) => (prev && list.some((d) => d._id === prev) ? prev : list[0]?._id || null));
      setLoadError('');
    } catch (e) {
      setLoadError(e.response?.data?.error || e.message || 'Could not load devices');
    }
  }, []);

  useEffect(() => {
    loadDevices();
    const id = setInterval(loadDevices, 30000);
    return () => clearInterval(id);
  }, [loadDevices]);

  // One live socket for the whole dashboard. It pushes device, location, call,
  // camera, photo and transfer events from the backend.
  useEffect(() => {
    const token = localStorage.getItem('fl_token');
    if (!token) return undefined;
    let closed = false;
    let retry = null;
    let ws = null;

    function applyEvent(evt) {
      if (!evt || !evt.type) return;
      if (evt.type === 'device.status') {
        setDevices((prev) => prev.map((d) => (d._id === evt.deviceId ? {
          ...d,
          lastKnownStatus: evt.lastKnownStatus ?? d.lastKnownStatus,
          lastSeenAt: evt.lastSeenAt ?? d.lastSeenAt,
        } : d)));
      } else if (evt.type === 'device.location') {
        setDevices((prev) => prev.map((d) => (d._id === evt.deviceId ? {
          ...d,
          lastLocation: evt.location ?? d.lastLocation,
          lastSeenAt: new Date().toISOString(),
        } : d)));
      } else if (evt.type === 'device.paired' && evt.device) {
        setDevices((prev) => (prev.some((d) => d._id === evt.device._id)
          ? prev.map((d) => (d._id === evt.device._id ? { ...d, ...evt.device } : d))
          : [evt.device, ...prev]));
        setSelectedId((prev) => prev || evt.device._id);
      } else if (evt.type === 'device.active.changed') {
        setDevices((prev) => prev.map((d) => (d._id === evt.deviceId ? { ...d, active: evt.active } : d)));
      }
    }

    function connect() {
      if (closed) return;
      ws = new WebSocket(`${wsBase()}/ws?token=${encodeURIComponent(token)}`);
      ws.onopen = () => setLive((l) => ({ ...l, connected: true }));
      ws.onmessage = (e) => {
        try {
          const evt = JSON.parse(e.data);
          if (evt.type === 'hello') return;
          applyEvent(evt);
          setLive((l) => ({ ...l, event: evt, seq: l.seq + 1 }));
        } catch { /* ignore bad frame */ }
      };
      ws.onclose = () => {
        setLive((l) => ({ ...l, connected: false }));
        if (!closed) retry = setTimeout(connect, 3000);
      };
      ws.onerror = () => { try { ws.close(); } catch { /* ignore */ } };
    }
    connect();
    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      try { ws?.close(); } catch { /* ignore */ }
    };
  }, []);

  async function togglePause() {
    if (!selected) return;
    try {
      const { data } = await client.patch(`/api/devices/${selected._id}/active`, { active: !selected.active });
      setDevices((prev) => prev.map((d) => (d._id === selected._id ? data.device : d)));
    } catch (e) {
      setLoadError(e.response?.data?.error || e.message);
    }
  }

  function renderTab() {
    if (!selected) return null;
    const props = { device: selected, liveEvent: live };
    switch (tab) {
      case 'location': return <LocationTab {...props} />;
      case 'camera': return <CameraTab {...props} />;
      case 'photos': return <PhotosTab {...props} />;
      case 'files': return <FileManagerTab {...props} />;
      case 'calllogs': return <CallLogsTab {...props} />;
      case 'recordings': return <CallRecordingsTab {...props} />;
      case 'liveaudio': return <LiveMicTab {...props} />;
      case 'sms': return <SmsLogsTab {...props} />;
      case 'notifications': return <NotificationsTab {...props} />;
      case 'usage': return <AppUsageTab {...props} />;
      case 'alerts': return <AlertsTab {...props} />;
      default: return <LocationTab {...props} />;
    }
  }

  const meta = TAB_META[tab] || TAB_META.location;
  const online = selected ? selected.active && isOnline(selected) : false;

  return (
    <div className="app-shell">
      <DeviceSidebar
        devices={devices}
        selected={selected}
        onSelect={(d) => setSelectedId(d._id)}
        onDevicesChanged={loadDevices}
        tab={tab}
        setTab={setTab}
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
      />

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} title="Open menu"><Icon name="menu" size={22} /></button>
            <div>
              <h1>{meta.title}</h1>
              <p>{meta.subtitle}</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className={`conn-pill ${live.connected ? 'on' : 'off'}`} title="Live update socket">
              <span className="live-dot on" style={{ opacity: live.connected ? 1 : 0.35 }} />
              {live.connected ? 'Live updates' : 'Reconnecting…'}
            </span>
            <div className="user-chip">
              <span className="user-avatar">{(user?.name || 'U').slice(0, 1).toUpperCase()}</span>
              <span className="user-name">{user?.name}</span>
            </div>
            <button className="btn btn-sm btn-ghost" onClick={logout}><Icon name="logout" size={16} /> Sign out</button>
          </div>
        </header>

        {loadError && <div className="banner error">{loadError}</div>}

        {selected ? (
          <>
            <section className="device-hero card">
              <div className="device-hero-main">
                <div className="device-hero-icon"><Icon name="device" size={24} /></div>
                <div className="device-hero-text">
                  <div className="device-hero-title">
                    <h2>{selected.label}</h2>
                    <span className={`status-pill ${online ? 'ok' : selected.active ? 'off' : 'warn'}`}>
                      <span className={`status-dot ${online ? 'ok' : selected.active ? 'off' : 'paused'}`} />
                      {online ? 'Online' : selected.active ? 'Offline' : 'Tracking paused'}
                    </span>
                  </div>
                  <span className="device-hero-sub">
                    {selected.model || 'Android phone'} • Last seen {timeAgo(selected.lastSeenAt)}
                    {selected.lastKnownStatus?.gpsEnabled === false ? ' • GPS off' : ''}
                    {selected.lastKnownStatus?.internetConnected === false ? ' • No internet' : ''}
                  </span>
                </div>
              </div>
              <div className="device-hero-actions">
                <button className={`btn ${selected.active ? 'btn-danger-soft' : 'btn-primary'}`} onClick={togglePause}>
                  <Icon name={selected.active ? 'pause' : 'play'} size={16} />
                  {selected.active ? 'Pause tracking' : 'Resume tracking'}
                </button>
              </div>
            </section>

            <div className="tab-panel" key={`${selected._id}-${tab}`}>{renderTab()}</div>
          </>
        ) : (
          <div className="empty-state card">
            <div className="empty-icon"><Icon name="device" size={34} /></div>
            <h3>No device selected</h3>
            <p>Pair your first phone from the left menu. Then open the phone app and enter the pairing key.</p>
          </div>
        )}
      </main>
    </div>
  );
}
