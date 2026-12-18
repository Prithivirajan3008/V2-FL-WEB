import { useCallback, useEffect, useRef, useState } from 'react';
import { wsBase } from '../api/client';
import Icon from './Icon';

export default function LiveMicTab({ device, liveEvent }) {
  const [listening, setListening] = useState(false);
  const [mode, setMode] = useState('mic');
  const [status, setStatus] = useState('idle');
  const [call, setCall] = useState(null);
  const [autoListen, setAutoListen] = useState(() => localStorage.getItem('fl_auto_live_audio') !== '0');
  const [error, setError] = useState('');
  const [capture, setCapture] = useState(null);
  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const nextTimeRef = useRef(0);
  const listeningRef = useRef(false);
  const modeRef = useRef('mic');
  const callRef = useRef(null);

  const stop = useCallback(() => {
    listeningRef.current = false;
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
    }
    const ctx = audioCtxRef.current;
    audioCtxRef.current = null;
    if (ctx) {
      try { ctx.close(); } catch { /* ignore */ }
    }
    setListening(false);
    setStatus('idle');
  }, []);

  const start = useCallback(async (reason = 'manual') => {
    if (listeningRef.current) return;
    const token = localStorage.getItem('fl_token');
    if (!token) {
      setStatus('login required');
      return;
    }
    setError('');
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      try { await ctx.resume(); } catch { /* needs a click */ }
      nextTimeRef.current = ctx.currentTime;

      // During a call, listen to the call stream that the phone already
      // sends. Normal manual listening turns on the phone microphone.
      const activeCall = callRef.current === 'offhook' || callRef.current === 'ringing';
      const listenToCall = reason === 'call' || (activeCall && reason !== 'mic');
      const mic = listenToCall ? '0' : '1';
      const url = `${wsBase()}/ws/audio?token=${encodeURIComponent(token)}&deviceId=${device._id}&mic=${mic}`;
      const ws = new WebSocket(url);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;
      modeRef.current = listenToCall ? 'call' : 'mic';
      setMode(modeRef.current);
      setStatus(listenToCall ? 'connecting to call…' : 'connecting…');

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        listeningRef.current = true;
        setListening(true);
        setStatus(ctx.state === 'suspended' ? 'tap Enable sound' : 'live');
      };
      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        listeningRef.current = false;
        setListening(false);
        setStatus('closed');
      };
      ws.onerror = () => {
        if (wsRef.current === ws) setStatus('connection error');
      };
      ws.onmessage = (evt) => {
        if (typeof evt.data === 'string') {
          try {
            const msg = JSON.parse(evt.data);
            if (msg.type === 'audio.ready') setStatus(ctx.state === 'suspended' ? 'tap Enable sound' : 'live');
          } catch { /* ignore */ }
          return;
        }
        if (!evt.data || evt.data.byteLength === 0) return;
        // Do not queue old audio while the browser blocks sound. Play only
        // fresh audio after the user enables sound.
        if (ctx.state !== 'running') return;
        if (nextTimeRef.current < ctx.currentTime) nextTimeRef.current = ctx.currentTime;
        if (nextTimeRef.current > ctx.currentTime + 2) nextTimeRef.current = ctx.currentTime;
        const int16 = new Int16Array(evt.data);
        const float32 = new Float32Array(int16.length);
        for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;
        const buffer = ctx.createBuffer(1, float32.length, 16000);
        buffer.copyToChannel(float32, 0);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        const t = Math.max(ctx.currentTime, nextTimeRef.current);
        src.start(t);
        nextTimeRef.current = t + buffer.duration;
      };
    } catch (e) {
      setError(e.message || 'Audio could not start');
      setStatus('error');
    }
  }, [device._id]);

  useEffect(() => () => stop(), [device._id, stop]);

  useEffect(() => {
    // Browsers block sound until the user taps or presses a key. Resume on
    // any interaction instead of waiting for the small button only.
    const unlock = () => {
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        ctx.resume().then(() => {
          nextTimeRef.current = ctx.currentTime;
          setStatus((s) => (s === 'tap Enable sound' ? 'live' : s));
        }).catch(() => { /* ignore */ });
      }
    };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }, []);

  useEffect(() => {
    const ev = liveEvent?.event;
    if (!ev || ev.deviceId !== device._id) return;
    if (ev.type === 'call.audio') {
      setCapture({ state: ev.state, source: ev.source || null });
      return;
    }
    if (ev.type !== 'call.state') return;
    callRef.current = ev.state;
    setCall(ev.state === 'idle' ? null : ev);
    if (ev.state === 'idle') setCapture(null);
    if (ev.state === 'ringing' || ev.state === 'offhook') {
      if (autoListen && !listeningRef.current) start('call');
    } else if (ev.state === 'idle' && modeRef.current === 'call' && listeningRef.current) {
      stop();
    }
  }, [liveEvent?.seq, device._id, autoListen, start, stop]);

  async function enableSound() {
    const ctx = audioCtxRef.current;
    if (ctx) {
      try {
        await ctx.resume();
        nextTimeRef.current = ctx.currentTime;
      } catch { /* ignore */ }
    }
    setStatus('live');
  }

  function toggleAuto(e) {
    const v = e.target.checked;
    setAutoListen(v);
    localStorage.setItem('fl_auto_live_audio', v ? '1' : '0');
  }

  const callActive = call?.state === 'offhook';
  const callRinging = call?.state === 'ringing';
  const audioSuspended = status === 'tap Enable sound';

  return (
    <div className="live-audio-page">
      <div className={`call-banner card ${callActive ? 'active' : callRinging ? 'ringing' : ''}`}>
        <div className="call-banner-icon"><Icon name="phone" size={24} /></div>
        <div className="call-banner-text">
          {callActive && (
            <>
              <strong>Call in progress{call.number ? ` • ${call.number}` : ''}</strong>
              <span>Incoming and outgoing call audio is streaming live from the phone.</span>
            </>
          )}
          {callRinging && (
            <>
              <strong>Incoming call{call.number ? ` • ${call.number}` : ''}</strong>
              <span>Audio starts when the call connects.</span>
            </>
          )}
          {!callActive && !callRinging && (
            <>
              <strong>No active call</strong>
              <span>When a call rings or connects, live audio can start here automatically.</span>
            </>
          )}
        </div>
        <div className="call-banner-state">
          {callActive && <span className="pill live-pill"><span className="pulse-dot" /> LIVE CALL</span>}
          {callRinging && <span className="pill warn-pill">RINGING</span>}
        </div>
      </div>

      {capture?.state === 'blocked' && (
        <div className="banner error" style={{ marginBottom: 14 }}>
          <Icon name="info" size={17} />
          <div>
            <strong>The phone blocks call audio</strong>
            <span>
              Android returned silence from every audio source. No app can record calls on this phone
              without system support. Try speakerphone, or use a phone that allows call recording.
            </span>
          </div>
        </div>
      )}

      <div className="live-audio-grid">
        <div className="card audio-stage">
          <div className={`audio-orb ${listening ? 'on' : ''}`}>
            <div className="orb-ring r1" />
            <div className="orb-ring r2" />
            <div className="orb-core"><Icon name="mic" size={38} /></div>
          </div>
          <h3>{mode === 'call' && listening ? 'Live call audio' : listening ? 'Phone microphone is live' : 'Live audio is off'}</h3>
          <p>
            {mode === 'call' && listening
              ? `Hearing live call audio from ${device.label}.`
              : listening
                ? `Streaming the microphone of ${device.label}.`
                : `Listen to the microphone or live call audio of ${device.label}.`}
          </p>
          <div className="audio-state-row">
            <span className={`status-pill ${status === 'live' ? 'ok' : listening ? 'warn' : ''}`}>
              <span className="live-dot on" style={{ opacity: listening ? 1 : 0.35 }} />
              {status}
            </span>
            {mode === 'call' && listening && <span className="pill">call audio</span>}
            {mode === 'mic' && listening && <span className="pill">phone mic</span>}
            {capture?.state === 'on' && capture.source && <span className="pill">source: {capture.source}</span>}
          </div>
          <div className="audio-buttons">
            {audioSuspended && (
              <button className="btn btn-primary" onClick={enableSound}><Icon name="volume" size={16} /> Enable sound</button>
            )}
            {listening && mode === 'call' ? (
              <>
                <button className="btn btn-primary" onClick={() => { stop(); setTimeout(() => start('mic'), 300); }}>
                  <Icon name="mic" size={16} /> Listen to phone mic
                </button>
                <button className="btn btn-danger" onClick={stop}><Icon name="stop" size={16} /> Stop</button>
              </>
            ) : (
              <button className={listening ? 'btn btn-danger' : 'btn btn-primary'} onClick={() => (listening ? stop() : start('manual'))}>
                <Icon name={listening ? 'stop' : 'play'} size={16} /> {listening ? 'Stop listening' : 'Start listening'}
              </button>
            )}
          </div>
          {error && <div className="banner error" style={{ marginTop: 14 }}>{error}</div>}
        </div>

        <div className="card">
          <h3 className="card-title"><Icon name="phone" size={18} /> Live call hearing</h3>
          <div className="setting-row">
            <div>
              <strong>Auto-listen during calls</strong>
              <span>Open the audio channel when a call rings or connects. Browsers may ask for one tap to allow sound.</span>
            </div>
            <label className="switch">
              <input type="checkbox" checked={autoListen} onChange={toggleAuto} />
              <span className="switch-track" />
            </label>
          </div>
          <div className="call-flow">
            <div className={`flow-step ${callRinging ? 'done' : ''}`}><span>1</span> Phone rings or you dial</div>
            <div className={`flow-step ${callActive ? 'done' : ''}`}><span>2</span> Call connects, recorder starts</div>
            <div className={`flow-step ${listening ? 'done' : ''}`}><span>3</span> Audio streams to this page</div>
            <div className={`flow-step ${callActive && listening ? 'done' : ''}`}><span>4</span> Recording saves when the call ends</div>
          </div>
          <div className="note-box">
            <Icon name="info" size={17} />
            <p>
              Android does not let normal apps capture cellular call audio directly. The phone turns on the speaker
              and records both sides with the microphone. Some phone models block the microphone during calls and
              return silence. If a recording is silent on your phone, use speakerphone or a different phone model.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
