import { useEffect, useState } from 'react';
import client from '../api/client';
import DeviceSidebar from '../components/DeviceSidebar';
import LocationTab from '../components/LocationTab';
import PhotosTab from '../components/PhotosTab';
import AppUsageTab from '../components/AppUsageTab';
import AlertsTab from '../components/AlertsTab';

import CallLogsTab from '../components/CallLogsTab';
import SmsLogsTab from '../components/SmsLogsTab';
import CallRecordingsTab from '../components/CallRecordingsTab';
import LiveMicTab from '../components/LiveMicTab';
import FileManagerTab from '../components/FileManagerTab';

import { useAuth } from '../context/AuthContext';

const TABS = ['Location', 'Photos', 'Call logs', 'SMS', 'Call recordings', 'Live mic', 'App usage', 'Files', 'Alerts'];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [devices, setDevices] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tab, setTab] = useState('Location');

  async function loadDevices() {
    const { data } = await client.get('/api/devices');
    setDevices(data.devices);
    if (!selected && data.devices.length) setSelected(data.devices[0]);
  }

  useEffect(() => {
    loadDevices();
    const id = setInterval(loadDevices, 15000); // keep status dots fresh
    return () => clearInterval(id);
  }, []);

  async function togglePause(device) {
    await client.patch(`/api/devices/${device._id}/active`, { active: !device.active });
    loadDevices();
  }

  return (
    <div className="app-shell">
      <DeviceSidebar devices={devices} selected={selected} onSelect={setSelected} onDevicesChanged={loadDevices} />
      <div className="main-content">
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 20 }}>
          <h2>{selected ? selected.label : 'No device selected'}</h2>
          <div>
            <span style={{ marginRight: 16, color: '#94a3b8' }}>{user?.name}</span>
            <button className="btn-danger" onClick={logout}>
              Sign out
            </button>
          </div>
        </div>

        {selected && (
          <>
            <div style={{ marginBottom: 12 }}>
              <button className="btn-danger" onClick={() => togglePause(selected)}>
                {selected.active ? 'Pause tracking' : 'Resume tracking'}
              </button>
            </div>

            <div className="tabs">
              {TABS.map((t) => (
                <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
                  {t}
                </button>
              ))}
            </div>
{tab === 'Location'         && <LocationTab device={selected} />}
{tab === 'Photos'           && <PhotosTab device={selected} />}
{tab === 'Call logs'        && <CallLogsTab device={selected} />}
{tab === 'SMS'              && <SmsLogsTab device={selected} />}
{tab === 'Call recordings'  && <CallRecordingsTab device={selected} />}
{tab === 'Live mic'         && <LiveMicTab device={selected} />}
{tab === 'App usage'        && <AppUsageTab device={selected} />}
{tab === 'Files'            && <FileManagerTab device={selected} />}
{tab === 'Alerts'           && <AlertsTab device={selected} />}
          </>
        )}

        {!selected && devices.length === 0 && (
          <div className="card">
            <p>No devices paired yet. Use the sidebar to pair your first device, then enter the pairing key in the Flutter app.</p>
          </div>
        )}
      </div>
    </div>
  );
}
