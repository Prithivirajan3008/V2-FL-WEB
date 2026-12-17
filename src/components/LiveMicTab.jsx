import { useEffect, useRef, useState } from 'react';
import { wsBase } from '../api/client';

const WS_BASE = wsBase();

export default function LiveMicTab({ device }) {
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState('idle');
  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const nextTimeRef = useRef(0);

  function stop() {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setListening(false);
    setStatus('idle');
  }

  function start() {
    const token = localStorage.getItem('fl_token');
    if (!token) {
      setStatus('login required');
      return;
    }
    const url = `${WS_BASE}/ws/audio?token=${encodeURIComponent(token)}&deviceId=${device._id}`;

    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      audioCtxRef.current = ctx;
      nextTimeRef.current = ctx.currentTime;

      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        setListening(true);
        setStatus('listening');
      };
      ws.onclose = () => {
        setListening(false);
        setStatus('closed');
      };
      ws.onerror = () => setStatus('error');

      ws.onmessage = (evt) => {
        if (typeof evt.data !== 'string' && evt.data.byteLength > 0) {
          const buf = evt.data;
          const int16 = new Int16Array(buf);
          const float32 = new Float32Array(int16.length);
          for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

          const buffer = ctx.createBuffer(1, float32.length, 16000);
          buffer.copyToChannel(float32, 0);

          const src = ctx.createBufferSource();
          src.buffer = buffer;
          src.connect(ctx.destination);

          // Schedule back-to-back to avoid clicks between chunks
          const t = Math.max(ctx.currentTime, nextTimeRef.current);
          src.start(t);
          nextTimeRef.current = t + buffer.duration;
        }
      };
    } catch (e) {
      setStatus(`error: ${e.message}`);
    }
  }

  useEffect(() => () => stop(), [device._id]);

  return (
    <div className="card">
      <p>
        Listen to live microphone audio from <strong>{device.label}</strong>. Audio only flows when the phone has the
        mic stream enabled in the app.
      </p>
      <button className={listening ? 'btn-danger' : 'btn-primary'} onClick={listening ? stop : start}>
        {listening ? 'Stop listening' : 'Start listening'}
      </button>
      <span style={{ marginLeft: 12, color: '#94a3b8' }}>Status: {status}</span>
    </div>
  );
}