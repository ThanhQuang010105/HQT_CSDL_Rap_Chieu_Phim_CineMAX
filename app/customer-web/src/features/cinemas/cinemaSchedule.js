export function cinemaMovies(rows, cinemaId, upcoming = []) {
  const future = new Set(upcoming.map(movie => movie.maPhim));
  const movies = new Map();
  for (const row of rows) {
    if (String(row.maCumRap) !== String(cinemaId) || future.has(row.maPhim)) continue;
    if (!movies.has(row.maPhim)) movies.set(row.maPhim, { ...row, shows: [] });
    movies.get(row.maPhim).shows.push(row);
  }
  return [...movies.values()].map(movie => ({ ...movie, shows: movie.shows.sort((a, b) => a.thoiGianBatDau.localeCompare(b.thoiGianBatDau) || a.maSuatChieu - b.maSuatChieu) }));
}
export function daysOfShows(shows) {
  return [...groupByFormat(shows, show => show.thoiGianBatDau.slice(0, 10))].sort(([a], [b]) => a.localeCompare(b));
}

export function groupByFormat(shows, groupKey) {
  const groups = new Map();
  for (const show of shows) {
    const key = groupKey(show);
    if (!groups.has(key)) groups.set(key, new Map());
    const formats = groups.get(key);
    const format = show.loaiPhong || 'Suất chiếu';
    if (!formats.has(format)) formats.set(format, []);
    formats.get(format).push(show);
  }
  return groups;
}
