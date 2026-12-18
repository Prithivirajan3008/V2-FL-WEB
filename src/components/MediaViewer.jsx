import { useCallback, useEffect, useState } from 'react';
import Icon from './Icon';
import { fetchBlob, saveBlob } from '../lib/media';

export default function MediaViewer({ items, index, onIndex, onClose }) {
  const [url, setUrl] = useState(null);
  const [blob, setBlob] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const item = index != null ? items?.[index] : null;

  const step = useCallback((d) => {
    if (!items?.length || index == null) return;
    onIndex((index + d + items.length) % items.length);
  }, [items, index, onIndex]);

  useEffect(() => {
    if (!item) return;
    let cancelled = false;
    let objectUrl = null;
    setLoading(true);
    setError('');
    setUrl(null);
    setBlob(null);
    if (item.url) {
      // Already loaded in memory (for example a preview from the file manager).
      setLoading(false);
      setBlob(item.blob || null);
      setUrl(item.url);
      return undefined;
    }
    fetchBlob(item.path)
      .then((b) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(b);
        setBlob(b);
        setUrl(objectUrl);
      })
      .catch((e) => { if (!cancelled) setError(e.message || 'Could not load this file'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [item?.path, item?.url, item?.blob]);

  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') step(-1);
      else if (e.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    const old = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = old;
    };
  }, [item, step, onClose]);

  if (!item) return null;

  return (
    <div className="viewer-backdrop" onClick={onClose}>
      <div className="viewer-shell" onClick={(e) => e.stopPropagation()}>
        <div className="viewer-top">
          <div className="viewer-title">
            <strong>{item.title || item.filename || 'Preview'}</strong>
            <span>{item.subtitle || ''}{items.length > 1 ? ` • ${index + 1} of ${items.length}` : ''}</span>
          </div>
          <div className="viewer-actions">
            {blob && (
              <button className="btn btn-sm" onClick={() => saveBlob(blob, item.filename || 'download')}>
                <Icon name="download" size={16} /> Download
              </button>
            )}
            <button className="icon-btn viewer-close" onClick={onClose} title="Close"><Icon name="close" size={22} /></button>
          </div>
        </div>
        <div className="viewer-stage">
          {items.length > 1 && (
            <button className="viewer-nav left" onClick={() => step(-1)} title="Previous"><Icon name="left" size={26} /></button>
          )}
          {loading && <div className="viewer-loading"><span className="spinner" /> Loading…</div>}
          {error && <div className="viewer-error">{error}</div>}
          {url && item.kind === 'video' && (
            <video key={url} src={url} controls autoPlay playsInline className="viewer-media" />
          )}
          {url && item.kind !== 'video' && (
            <img key={url} src={url} alt={item.title || item.filename || 'Preview'} className="viewer-media" />
          )}
          {items.length > 1 && (
            <button className="viewer-nav right" onClick={() => step(1)} title="Next"><Icon name="right" size={26} /></button>
          )}
        </div>
      </div>
    </div>
  );
}
