import client, { API_BASE } from '../api/client';

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
  if (v < 1024 * 1024 * 1024) return `${(v / (1024 * 1024)).toFixed(1)} MB`;
  return `${(v / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatDuration(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString();
}

export function timeAgo(value) {
  if (!value) return 'never';
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return 'never';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function fileKind(name) {
  const ext = String(name || '').split('.').pop().toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'heic', 'heif'].includes(ext)) return 'image';
  if (['mp4', 'mkv', 'mov', 'webm', '3gp', 'avi', 'm4v'].includes(ext)) return 'video';
  if (['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus', 'amr'].includes(ext)) return 'audio';
  if (['pdf', 'txt', 'json', 'csv', 'doc', 'docx', 'xls', 'xlsx', 'zip', 'apk'].includes(ext)) return 'doc';
  return 'other';
}

function authHeader() {
  const token = localStorage.getItem('fl_token') || '';
  return { Authorization: `Bearer ${token}` };
}

// Fetch an authenticated file as a Blob. Streams the response to report progress.
export async function fetchBlob(path, onProgress) {
  const url = /^https?:/i.test(path) ? path : `${API_BASE}${path}`;
  const res = await fetch(url, { headers: authHeader() });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.error) msg = data.error;
    } catch {
      // response was not JSON
    }
    throw new Error(msg);
  }
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body?.getReader) {
    const blob = await res.blob();
    onProgress?.({ loaded: blob.size, total: blob.size || total });
    return blob;
  }
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress?.({ loaded, total });
  }
  return new Blob(chunks, { type: res.headers.get('content-type') || 'application/octet-stream' });
}

export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'download';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Start a phone -> server transfer, wait for chunked upload, then fetch the file.
// onProgress gets { phase, loaded, total, received, ready }.
export async function fetchPhoneFile(deviceId, filePath, onProgress) {
  const { data } = await client.get(`/api/devices/fs/${deviceId}/download`, {
    params: { path: filePath },
  });
  const ticket = data.uploadTicket;
  const started = Date.now();
  let status;
  for (;;) {
    const r = await client.get(`/api/devices/fs/download-status/${ticket}`);
    status = r.data;
    onProgress?.({
      phase: 'phone',
      loaded: status.received || 0,
      total: status.totalSize || 0,
      ready: !!status.ready,
    });
    if (status.ready) break;
    if (status.error) throw new Error(status.error);
    if (Date.now() - started > 15 * 60 * 1000) throw new Error('Phone upload timed out');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const blob = await fetchBlob(`/api/devices/fs/download-result/${ticket}`, (p) => {
    onProgress?.({ phase: 'download', ...p, total: p.total || status.totalSize || 0 });
  });
  return { blob, filename: status.filename || filePath.split('/').pop() || 'file' };
}

export function isOnline(device) {
  if (!device?.lastSeenAt) return false;
  return Date.now() - new Date(device.lastSeenAt).getTime() < 60_000;
}
