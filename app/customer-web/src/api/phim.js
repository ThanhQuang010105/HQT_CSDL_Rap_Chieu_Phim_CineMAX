export async function docPhimSapChieu(signal) {
  const response = await fetch('/api/phim/sap-chieu', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Không thể tải phim sắp chiếu. Vui lòng thử lại.');
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error('Danh sách phim sắp chiếu không hợp lệ.');
  return rows;
}
