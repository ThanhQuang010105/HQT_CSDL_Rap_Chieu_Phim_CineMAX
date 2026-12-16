import './homeBanners.css';

export function urlAnhBanner(objectKey, publicUrl = import.meta.env.R2__PublicUrl) {
  if (!objectKey || !publicUrl) return null;
  try {
    const base = new URL(publicUrl.trim().replace(/\/+$/, '') + '/');
    if (!['http:', 'https:'].includes(base.protocol)) return null;
    const parts = objectKey.split('/');
    if (parts.some(part => part === '.' || part === '..')) return null;
    return new URL(parts.map(encodeURIComponent).join('/'), base).href;
  } catch { return null; }
}

function lienKetBanner(value) {
  if (!value || value.startsWith('//') || value.includes('\\') || Array.from(value).some(char => char.charCodeAt(0) < 32)) return null;
  try {
    const url = new URL(value, location.origin);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

function muiTen(direction) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '3.5');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', direction === 'prev' ? 'm15 5-7 7 7 7' : 'm9 5 7 7-7 7');
  svg.append(path);
  return svg;
}

export function ganBannerTrangChu() {
  const root = document.getElementById('home-banners');
  if (!root) return;
  let banners = [];
  let selected = 0;
  let request;
  const slide = document.createElement('div');
  slide.className = 'home-banner-slide';
  slide.setAttribute('role', 'group');
  slide.setAttribute('aria-roledescription', 'trang chiếu');
  const prev = document.createElement('button');
  const next = document.createElement('button');
  for (const [button, direction, label] of [[prev, 'prev', 'Banner trước'], [next, 'next', 'Banner tiếp theo']]) {
    button.type = 'button';
    button.className = 'home-banner-arrow home-banner-' + direction;
    button.setAttribute('aria-label', label);
    button.append(muiTen(direction));
  }
  const status = document.createElement('span');
  status.className = 'sr-only';
  status.setAttribute('aria-live', 'polite');
  root.append(slide, prev, next, status);

  function render(direction = 0) {
    if (!banners.length) { root.hidden = true; return; }
    selected = (selected + banners.length) % banners.length;
    const item = banners[selected];
    const image = document.createElement('img');
    image.src = item.imageUrl;
    image.alt = item.tieuDe;
    image.width = 1500;
    image.height = 450;
    image.decoding = 'async';
    image.fetchPriority = 'high';
    image.addEventListener('error', () => {
      if (!image.isConnected) return;
      banners = banners.filter(banner => banner.maBanner !== item.maBanner);
      render();
    }, { once: true });
    const href = lienKetBanner(item.linkLienKet);
    slide.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
    const previousFrame = slide.querySelector('.home-banner-frame:not([aria-hidden])');
    const frame = document.createElement('div');
    frame.className = 'home-banner-frame';
    slide.replaceChildren(frame);
    if (href) {
      const link = document.createElement('a');
      link.href = href;
      link.append(image);
      frame.append(link);
    } else frame.append(image);
    if (direction && previousFrame && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      previousFrame.setAttribute('aria-hidden', 'true');
      previousFrame.inert = true;
      slide.prepend(previousFrame);
      const options = { duration: 380, easing: 'cubic-bezier(.22,.61,.36,1)' };
      previousFrame.animate([
        { transform: 'translateX(0)' },
        { transform: `translateX(${-direction * 100}%)` },
      ], options).finished.catch(() => {}).finally(() => previousFrame.remove());
      frame.animate([
        { transform: `translateX(${direction * 100}%)` },
        { transform: 'translateX(0)' },
      ], options);
    }
    slide.setAttribute('aria-label', (selected + 1) + ' / ' + banners.length + ' · ' + item.tieuDe);
    prev.hidden = next.hidden = banners.length < 2;
    status.textContent = 'Banner ' + (selected + 1) + ' / ' + banners.length;
    root.hidden = false;
  }
  prev.onclick = () => { selected--; render(-1); };
  next.onclick = () => { selected++; render(1); };
  root.addEventListener('keydown', event => {
    if (banners.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    selected += event.key === 'ArrowLeft' ? -1 : 1;
    render(event.key === 'ArrowLeft' ? -1 : 1);
  });
  async function load() {
    request?.abort();
    const current = new AbortController();
    request = current;
    try {
      const response = await fetch('/api/banner', { cache: 'no-store', signal: current.signal });
      if (!response.ok) throw new Error('Không tải được banner.');
      const rows = await response.json();
      if (current.signal.aborted) return;
      if (!Array.isArray(rows)) throw new Error('Danh sách banner không hợp lệ.');
      const updated = rows.map(item => ({ ...item, imageUrl: urlAnhBanner(item.objectKey) })).filter(item => item.imageUrl);
      if (JSON.stringify(updated) === JSON.stringify(banners)) return;
      const previous = banners[selected]?.maBanner;
      banners = updated;
      banners.forEach(item => { const image = new Image(); image.src = item.imageUrl; });
      selected = Math.max(0, banners.findIndex(item => item.maBanner === previous));
      render();
    } catch {
      if (current.signal.aborted) return;
      banners = [];
      root.hidden = true;
    } finally {
      if (!current.signal.aborted) root.setAttribute('aria-busy', 'false');
    }
  }
  const home = document.getElementById('view-home');
  new MutationObserver(() => { if (home.classList.contains('active')) load(); })
    .observe(home, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && home.classList.contains('active')) load(); });
  window.setInterval(() => { if (!document.hidden && home.classList.contains('active')) load(); }, 60_000);
  load();
}
