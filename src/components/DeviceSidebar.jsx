import { useState } from 'react';
import client from '../api/client';

export default function DeviceSidebar({ devices, selected, onSelect, onDevicesChanged }) {
  const [label, setLabel] = useState('');
  const [newKey, setNewKey] = useState(null);

  async function pairDevice(e) {
    e.preventDefault();
    if (!label.trim()) return;
    const { data } = await client.post('/api/devices', { label });
    setNewKey(data.device.deviceKey);
    setLabel('');
    onDevicesChanged();
  }

  function statusClass(device) {
    if (!device.active) return 'status-unknown';
    if (device.lastKnownStatus?.gpsEnabled === false || device.lastKnownStatus?.internetConnected === false)
      return 'status-bad';
    if (device.lastKnownStatus?.gpsEnabled && device.lastKnownStatus?.internetConnected) return 'status-ok';
    return 'status-unknown';
  }

  return (
    <div className="sidebar">
      <h1>Family Locator</h1>

      {devices.map((d) => (
        <div
          key={d._id}
          className={`device-item ${selected?._id === d._id ? 'active' : ''}`}
          onClick={() => onSelect(d)}
        >
          <span>
            <span className={`status-dot ${statusClass(d)}`}></span>
            {d.label}
          </span>
        </div>
      ))}

      <form onSubmit={pairDevice} style={{ marginTop: 20 }}>
        <input
          className="form-input"
          placeholder="New device label (e.g. Kavya's phone)"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <button className="btn-primary" style={{ width: '100%' }} type="submit">
          Pair device
        </button>
      </form>

      {newKey && (
        <div className="card" style={{ marginTop: 12, fontSize: 12, wordBreak: 'break-all' }}>
          <strong>Pairing key (enter this in the app once):</strong>
          <p>{newKey}</p>
          <button className="btn-primary" onClick={() => setNewKey(null)}>
            Done
          </button>
        </div>
      )}
    </div>
  );
}
