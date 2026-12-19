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
  const days = new Map();
  for (const show of shows) {
    const date = show.thoiGianBatDau.slice(0, 10);
    if (!days.has(date)) days.set(date, new Map());
    const format = show.loaiPhong || 'Suất chiếu';
    if (!days.get(date).has(format)) days.get(date).set(format, []);
    days.get(date).get(format).push(show);
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b));
}
