import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cinemaMovies, daysOfShows } from '../../src/features/cinemas/cinemaSchedule.js';

test('lịch theo rạp không lẫn rạp khác hoặc phim sắp chiếu, giữ mỗi suất riêng', () => {
  const rows = [
    { maPhim: 1, maCumRap: 2, maSuatChieu: 10, thoiGianBatDau: '2030-01-01T12:00:00' },
    { maPhim: 1, maCumRap: 1, maSuatChieu: 11, thoiGianBatDau: '2030-01-02T12:00:00', loaiPhong: '3D' },
    { maPhim: 1, maCumRap: 1, maSuatChieu: 12, thoiGianBatDau: '2030-01-01T12:00:00', loaiPhong: '2D Standard' },
    { maPhim: 2, maCumRap: 1, maSuatChieu: 13, thoiGianBatDau: '2030-02-01T12:00:00' },
  ];
  const movies = cinemaMovies(rows, '1', [{ maPhim: 2 }]);
  assert.equal(movies.length, 1);
  assert.deepEqual(movies[0].shows.map(row => row.maSuatChieu), [12,11]);
  assert.deepEqual(daysOfShows(movies[0].shows).map(([day, formats]) => [day, [...formats.keys()]]), [['2030-01-01',['2D Standard']],['2030-01-02',['3D']]]);
});
