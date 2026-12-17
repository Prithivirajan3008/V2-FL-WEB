import { useEffect, useState } from 'react';
import client from '../api/client';

function PhotoImage({ gridFsId, filename }) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let objectUrl = null;
    let cancelled = false;
    client
      .get(`/api/photos/file/${gridFsId}`, { responseType: 'blob' })
      .then(({ data }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(data);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [gridFsId]);

  if (failed) return null;
  if (!url) return <div style={{ minHeight: 100 }} />;

  return (
    <a href={url} target="_blank" rel="noreferrer" download={filename}>
      <img src={url} alt={filename} />
    </a>
  );
}

export default function PhotosTab({ device }) {
  const [photos, setPhotos] = useState([]);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
    setPhotos([]);
  }, [device._id]);

  useEffect(() => {
    client
      .get(`/api/photos/${device._id}?page=${page}`)
      .then(({ data }) => {
        setPhotos((prev) => (page === 1 ? data.photos : [...prev, ...data.photos]));
      })
      .catch(() => {});
  }, [device._id, page]);

  return (
    <div>
      {photos.length === 0 && <p>No backed-up photos yet.</p>}
      <div className="photo-grid">
        {photos.map((p) => (
          <PhotoImage key={p._id} gridFsId={p.gridFsId} filename={p.filename} />
        ))}
      </div>
      {photos.length > 0 && photos.length % 40 === 0 && (
        <button className="btn-primary" style={{ marginTop: 16 }} onClick={() => setPage((p) => p + 1)}>
          Load more
        </button>
      )}
    </div>
  );
}
