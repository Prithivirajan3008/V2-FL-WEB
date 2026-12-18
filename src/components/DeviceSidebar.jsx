import { useState } from 'react';
import client from '../api/client';
import Icon from './Icon';
import { NAV_GROUPS } from '../nav';
import { isOnline, timeAgo } from '../lib/media';

function statusOf(device) {
  if (!device.active) return { cls: 'paused', text: 'Paused' };
  if (isOnline(device)) return { cls: 'ok', text: 'Online' };
  return { cls: 'off', text: device.lastSeenAt ? `Offline • ${timeAgo(device.lastSeenAt)}` : 'Not paired yet' };
}

export default function DeviceSidebar({
  devices, selected, onSelect, onDevicesChanged, tab, setTab, open, onClose,
}) {
  const [label, setLabel] = useState('');
  const [created, setCreated] = useState(null);
  const [pairing, setPairing] = useState(false);
  const [pairError, setPairError] = useState('');

  async function pairDevice(e) {
    e.preventDefault();
    if (!label.trim() || pairing) return;
    setPairing(true);
    setPairError('');
    try {
      const { data } = await client.post('/api/devices', { label: label.trim() });
      setCreated(data.device.label);
      setLabel('');
      onDevicesChanged();
    } catch (err) {
      setPairError(err.response?.data?.error || err.message || 'Could not pair device');
    } finally {
      setPairing(false);
    }
  }

  function go(id) {
    setTab(id);
    onClose?.();
  }

  return (
    <>
      {open && <div className="sidebar-scrim" onClick={onClose} />}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Icon name="pin" size={22} /></div>
          <div>
            <strong>Family Locator</strong>
            <span>Control center</span>
          </div>
          <button className="icon-btn sidebar-close" onClick={onClose} title="Close menu"><Icon name="close" size={20} /></button>
        </div>

        <div className="side-section">
          <div className="side-label">Devices</div>
          <div className="device-list">
            {devices.length === 0 && <p className="side-empty">No devices paired yet.</p>}
            {devices.map((d) => {
              const st = statusOf(d);
              return (
                <button
                  key={d._id}
                  className={`device-item ${selected?._id === d._id ? 'active' : ''}`}
                  onClick={() => { onSelect(d); onClose?.(); }}
                >
                  <span className="device-avatar"><Icon name="device" size={18} /></span>
                  <span className="device-text">
                    <strong>{d.label}</strong>
                    <span><span className={`status-dot ${st.cls}`} /> {st.text}</span>
                  </span>
                  {selected?._id === d._id && <Icon name="check" size={16} className="device-check" />}
                </button>
              );
            })}
          </div>

          <form className="pair-form" onSubmit={pairDevice}>
            <input
              className="form-input"
              placeholder="New device name"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
            <button className="btn btn-primary full" type="submit" disabled={pairing || !label.trim()}>
              {pairing ? <span className="spinner" /> : <Icon name="plus" size={16} />} Add device
            </button>
          </form>
          {pairError && <div className="banner error small">{pairError}</div>}
          {created && (
            <div className="pair-key">
              <strong>Device created</strong>
              <p>
                On the phone, enter <b>{created}</b> and your account password.
                No pairing key is needed.
              </p>
              <div className="pair-key-actions">
                <button className="btn btn-sm" onClick={() => setCreated(null)}>Done</button>
              </div>
            </div>
          )}
        </div>

        <nav className="side-nav">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="nav-group">
              <div className="side-label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={`nav-item ${tab === item.id ? 'active' : ''}`}
                  onClick={() => go(item.id)}
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                  {item.id === 'liveaudio' && <span className="nav-hot" title="Live audio" />}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <Icon name="lock" size={17} />
          <span>Private family network</span>
        </div>
      </aside>
    </>
  );
}
