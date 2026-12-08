// Lớp Tailwind dùng chung cho các màn hình quầy bán vé (giữ cùng kiểu nút với quầy dịch vụ).
export const nut = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-colors motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:cursor-not-allowed';
export const nutChinh = `${nut} bg-brand text-white hover:bg-brand-dark disabled:bg-line disabled:text-muted`;
export const nutPhu = `${nut} border border-line bg-white text-ink hover:bg-canvas disabled:text-muted`;
export const nutNguyHiem = `${nut} border border-danger/40 bg-white text-danger hover:bg-danger-soft disabled:border-line disabled:text-muted`;
export const khung = 'rounded-xl border border-line bg-white';
