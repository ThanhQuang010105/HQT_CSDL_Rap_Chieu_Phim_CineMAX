import React, { useState } from 'react';
import Dialog from '../../components/ui/Dialog';
import { safeLink } from '../../api/banner';
import { TrailerIcon } from './MovieIcons';

function trailerPlayer(link) {
  const url = new URL(link);
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let id;
  if (host === 'youtu.be') id = url.pathname.split('/')[1];
  if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
    id = url.pathname === '/watch' ? url.searchParams.get('v')
      : /^\/(embed|shorts|live)\//.test(url.pathname) ? url.pathname.split('/')[2] : null;
  }
  if (id && /^[A-Za-z0-9_-]{11}$/.test(id)) {
    return { type: 'youtube', src: 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0' };
  }
  if (/\.(mp4|webm)$/i.test(url.pathname)) return { type: 'video', src: link };
  return null;
}

export default function Trailer({ movie, className }) {
  const [open, setOpen] = useState(false);
  const link = safeLink(movie.linkTrailer);
  if (!link) return null;
  const player = trailerPlayer(link);
  return <>
    <button type="button" className={className} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <TrailerIcon /><span>Xem Trailer</span>
    </button>
    {open && <Dialog title={'Trailer · ' + movie.tenPhim} className="trailer-dialog" onClose={() => setOpen(false)}>
      {player?.type === 'youtube' ? <iframe className="trailer-player" src={player.src}
        title={'Trailer phim ' + movie.tenPhim} allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen />
        : player?.type === 'video' ? <video className="trailer-player" src={player.src} controls autoPlay playsInline />
        : <p role="status">Đường dẫn trailer này chưa hỗ trợ phát trong trang.</p>}
    </Dialog>}
  </>;
}
