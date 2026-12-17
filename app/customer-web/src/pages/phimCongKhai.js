import { goiKhach } from '../api/khach.js';
import { urlAnhBanner } from './homeBanners.js';

function trailer(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

function thongTin(phim) {
  const dong = [
    ['Đạo diễn', phim.daoDien], ['Diễn viên', phim.dienVien],
    ['Ngôn ngữ', phim.ngonNgu], ['Quốc gia', phim.quocGia],
  ].filter(([, data]) => data).map(([label, data]) => label + ' · ' + data);
  return [phim.moTa || 'Nội dung đang được cập nhật.', ...dong].join('\n');
}

function thePhim(phim, index, bridge) {
  const card = document.createElement('article');
  card.className = 'movie-card';
  const age = phim.gioiHanTuoi ? 'T' + phim.gioiHanTuoi : 'P';
  Object.assign(card.dataset, { maPhim: phim.maPhim, title: phim.tenPhim, age, genre: phim.theLoai || '' });
  card.innerHTML = `
    <div class="movie-art"><span class="poster-empty"></span><span class="film-format"></span></div>
    <div class="film-body"><h3></h3><div class="film-actions">
      <a class="trailer-link" target="_blank" rel="noopener noreferrer">Trailer</a>
      <button type="button" class="btn-action btn-primary">Đặt vé</button>
    </div></div>`;
  card.querySelector('h3').textContent = phim.tenPhim;
  card.querySelector('.poster-empty').textContent = phim.tenPhim;
  card.querySelector('.film-format').textContent = phim.thoiLuong + ' phút';
  const src = urlAnhBanner(phim.objectKey);
  if (src) {
    const img = document.createElement('img');
    img.alt = phim.tenPhim;
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    img.src = src;
    card.querySelector('.movie-art').prepend(img);
  }
  const link = card.querySelector('a');
  const href = trailer(phim.linkTrailer);
  if (href) link.href = href;
  else link.remove();
  const button = card.querySelector('button');
  button.onclick = () => bridge.openMovieDetail(index);
  return card;
}

export async function taiPhim(bridge, dongBo) {
  const track = document.getElementById('film-carousel-track');
  const status = document.getElementById('catalog-status');
  track.replaceChildren();
  bridge.quickMovies.length = 0;
  status.textContent = 'Đang tải phim…';
  try {
    const ds = await goiKhach('datve/phim');
    if (!Array.isArray(ds)) throw new Error();
    const cards = ds.map((p, i) => thePhim(p, i, bridge));
    for (const p of ds) bridge.quickMovies.push({ maPhim: p.maPhim, title: p.tenPhim, summary: thongTin(p) });
    track.replaceChildren(...cards);
    status.textContent = ds.length ? '' : 'Hiện chưa có phim trong danh mục.';
    dongBo();
  } catch {
    status.textContent = 'Không tải được danh mục phim. ';
    const retry = document.createElement('button');
    retry.className = 'btn-action btn-ghost';
    retry.textContent = 'Thử lại';
    retry.onclick = () => taiPhim(bridge, dongBo);
    status.append(retry);
  }
}
