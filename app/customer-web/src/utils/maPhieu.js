export function docMaPhieu(value) {
  const raw = value.trim().replace(/^(?:PD|DV)-/i, '');
  return /^[1-9]\d*$/.test(raw) && Number(raw) <= 2147483647 ? Number(raw) : null;
}
