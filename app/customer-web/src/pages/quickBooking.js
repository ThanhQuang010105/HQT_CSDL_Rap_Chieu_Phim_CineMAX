import './quickBooking.css';

export function ganDatVeNhanh(onBook, formatDate) {
  const root = document.getElementById('home-filter-bar');
  const selects = ['cinema', 'movie', 'date', 'showtime'].map(key => root.querySelector(`[data-quick="${key}"]`));
  const button = root.querySelector('[data-quick-book]');
  let rows = [];
  const placeholders = ['1. Chọn Rạp', '2. Chọn Phim', '3. Chọn Ngày', '4. Chọn Suất'];
  function refresh(from = 0) {
    for (let index = from; index < selects.length; index++) {
      const select = selects[index];
      const previous = select.value;
      const available = rows.filter(row =>
        (index < 1 || String(row.maCumRap) === selects[0].value) &&
        (index < 2 || String(row.maPhim) === selects[1].value) &&
        (index < 3 || row.thoiGianBatDau.slice(0, 10) === selects[2].value));
      const options = new Map();
      for (const row of available) {
        const values = [String(row.maCumRap), String(row.maPhim), row.thoiGianBatDau.slice(0, 10), String(row.maSuatChieu)];
        const labels = [row.tenCumRap, row.tenPhim, formatDate(values[2]), `${row.thoiGianBatDau.slice(11, 16)} · ${row.tenPhong}`];
        options.set(values[index], labels[index]);
      }
      select.replaceChildren(new Option(placeholders[index], ''));
      for (const [value, label] of options) select.add(new Option(label, value));
      select.value = options.has(previous) ? previous : '';
      select.disabled = !options.size || (index > 0 && !selects[index - 1].value);
    }
    button.disabled = !selects[3].value;
  }
  selects.forEach((select, index) => select.addEventListener('change', () => refresh(index + 1)));
  button.addEventListener('click', () => {
    const selected = rows.find(row => String(row.maSuatChieu) === selects[3].value);
    if (selected && !button.disabled) onBook(selected.maSuatChieu);
  });
  refresh();
  return data => { rows = data; refresh(); };
}
