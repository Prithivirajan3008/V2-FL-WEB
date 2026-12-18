import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { formatDuration } from '../lib/media';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const audioRef = useRef(null);
  const autoplayRef = useRef(false);
  const nextRef = useRef(() => {});
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState({ current: 0, duration: 0 });
  const [volume, setVolume] = useState(1);
  const [error, setError] = useState('');

  const current = queue[index] || null;

  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'auto';
    audioRef.current = audio;
    const onTime = () => setProgress({ current: audio.currentTime || 0, duration: audio.duration || 0 });
    const onPlay = () => { setPlaying(true); setError(''); };
    const onPause = () => setPlaying(false);
    const onEnded = () => { nextRef.current(false); };
    const onErr = () => { setPlaying(false); setError('This audio file could not be played.'); };
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('durationchange', onTime);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onErr);
    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('durationchange', onTime);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onErr);
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!current) {
      audio.pause();
      audio.removeAttribute('src');
      setPlaying(false);
      setProgress({ current: 0, duration: 0 });
      return;
    }
    if (audio.src !== current.url) {
      audio.src = current.url;
      setProgress({ current: 0, duration: 0 });
      audio.load();
    }
    if (autoplayRef.current) {
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }, [current?.url]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const play = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
  }, [current]);

  const pause = useCallback(() => {
    audioRef.current?.pause();
  }, []);

  const toggle = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !current) return;
    if (audio.paused) audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    else audio.pause();
  }, [current]);

  const step = useCallback((delta, auto = true) => {
    if (!queue.length) return;
    autoplayRef.current = auto;
    setIndex((i) => (i + delta + queue.length) % queue.length);
  }, [queue.length]);

  const next = useCallback((auto = true) => step(1, auto), [step]);
  const prev = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      return;
    }
    step(-1, true);
  }, [step]);
  nextRef.current = next;

  const playList = useCallback((tracks, start = 0) => {
    if (!tracks?.length) return;
    const safeStart = Math.max(0, Math.min(start, tracks.length - 1));
    const target = tracks[safeStart];
    const audio = audioRef.current;
    if (current && target && current.id && current.id === target.id && audio) {
      // Same track: just play it again.
      autoplayRef.current = true;
      if (audio.src !== target.url) {
        audio.src = target.url;
        audio.load();
      }
      audio.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      return;
    }
    autoplayRef.current = true;
    setQueue((old) => {
      for (const t of old) {
        if (t.url?.startsWith('blob:') && !tracks.some((n) => n.url === t.url)) {
          URL.revokeObjectURL(t.url);
        }
      }
      return tracks;
    });
    setIndex(safeStart);
    setError('');
  }, [current]);

  const seek = useCallback((fraction) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration) return;
    audio.currentTime = fraction * audio.duration;
    setProgress((p) => ({ ...p, current: audio.currentTime }));
  }, []);

  const clear = useCallback(() => {
    const audio = audioRef.current;
    if (audio) audio.pause();
    autoplayRef.current = false;
    setQueue((old) => {
      for (const t of old) {
        if (t.url?.startsWith('blob:')) URL.revokeObjectURL(t.url);
      }
      return [];
    });
    setIndex(0);
    setPlaying(false);
    setError('');
  }, []);

  const duration = Number.isFinite(progress.duration) ? progress.duration : 0;
  const pct = duration > 0 ? Math.min(100, (progress.current / duration) * 100) : 0;

  return (
    <PlayerContext.Provider value={{ playList, toggle, next, prev, pause, play, clear, current, playing, queue, index, seek }}>
      {children}
      {current && (
        <div className="player-dock">
          <div className="player-track">
            <div className="player-art"><Icon name="music" size={22} /></div>
            <div className="player-meta">
              <strong>{current.title || 'Audio'}</strong>
              <span>{error || current.subtitle || 'Now playing'}</span>
            </div>
          </div>
          <div className="player-controls">
            <button className="icon-btn" onClick={prev} title="Previous"><Icon name="left" size={18} /></button>
            <button className="player-play" onClick={toggle} title={playing ? 'Pause' : 'Play'}>
              <Icon name={playing ? 'pause' : 'play'} size={20} />
            </button>
            <button className="icon-btn" onClick={() => next(true)} title="Next"><Icon name="right" size={18} /></button>
          </div>
          <div className="player-seek">
            <span>{formatDuration(progress.current)}</span>
            <div
              className="seek-bar"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                seek(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
              }}
            >
              <div className="seek-fill" style={{ width: `${pct}%` }} />
            </div>
            <span>{formatDuration(duration)}</span>
          </div>
          <div className="player-volume">
            <Icon name="volume" size={17} />
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume"
            />
          </div>
          <button className="icon-btn" onClick={clear} title="Close player"><Icon name="close" size={18} /></button>
        </div>
      )}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  return useContext(PlayerContext);
}
