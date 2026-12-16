import React, { useEffect, useRef, useState } from 'react';
import { Clapperboard, ImagePlus, Play } from 'lucide-react';
import Dialog, { dialogSecondary } from '../../../components/ui/Dialog';
import urlAnhR2 from '../../../components/urlAnhR2';
import { idTrailer } from './phimApi';

export function Poster({ objectKey, preview, className = '' }) {
  const src = preview || urlAnhR2(objectKey);
  const [failed, setFailed] = useState(null);
  return <div className={'movie-poster ' + className}>
    {src && failed !== src
      ? <img src={src} alt="" loading={preview ? 'eager' : 'lazy'} onError={() => setFailed(src)} />
      : <span className="movie-poster-empty"><Clapperboard size={28} strokeWidth={1.5} aria-hidden="true" /><span>Chưa có poster</span></span>}
  </div>;
}

export function PosterInput({ item, file, setFile, progress, busy }) {
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const input = useRef(null);
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  async function pick(files) {
    if (busy || !files?.length) return;
    const [next] = files;
    if (files.length !== 1 || !['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
      setError('Chọn một ảnh JPG, PNG hoặc WebP.');
      return;
    }
    if (next.size > 5 * 1024 * 1024) {
      setError('Ảnh vượt quá 5 MiB.');
      return;
    }
    setError('');
    setFile(next);
  }

  return <div className="space-y-2"
    onDragOver={event => event.preventDefault()}
    onDrop={event => { event.preventDefault(); pick(event.dataTransfer.files); }}>
    <Poster objectKey={item?.objectKey} preview={file ? preview : null} className="mx-auto w-36" />
    <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
      onChange={event => { pick(event.currentTarget.files); event.currentTarget.value = ''; }} />
    <div className="flex flex-wrap gap-2">
      <button type="button" className={dialogSecondary + ' gap-2'} disabled={busy} onClick={() => input.current?.click()}>
        <ImagePlus size={17} /> {item?.objectKey || file ? 'Thay poster' : 'Chọn poster'}
      </button>
      {file && <button type="button" className={dialogSecondary} disabled={busy} onClick={() => setFile(null)}>Bỏ ảnh mới</button>}
    </div>
    <p className="text-xs text-muted">Kéo thả ảnh dọc 2:3 · JPG, PNG, WebP · Tối đa 5 MiB</p>
    {error && <p className="text-sm text-danger" role="alert">{error}</p>}
    {progress !== null && <div className="text-sm" role="status">
      <progress value={progress} max={100} aria-label="Tiến độ tải poster" className="w-full" /> Đang tải poster {progress}%
    </div>}
  </div>;
}

export function TrailerPreview({ link }) {
  const [open, setOpen] = useState(false);
  const id = idTrailer(link);
  return <>
    <button type="button" className={dialogSecondary + ' gap-2'} disabled={!id} onClick={() => setOpen(true)}><Play size={15} /> Xem trailer</button>
    <Dialog open={open && Boolean(id)} title="Xem trước trailer" onDismiss={() => setOpen(false)} className="!max-w-3xl">
      {open && id && <iframe className="aspect-video w-full rounded-lg" title="Trailer phim"
        src={'https://www.youtube-nocookie.com/embed/' + id} allow="encrypted-media; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />}
    </Dialog>
  </>;
}
