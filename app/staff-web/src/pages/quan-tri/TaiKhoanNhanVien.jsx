import React, { useCallback, useEffect, useState } from 'react';
import { goiTaiKhoan } from '../../api/taiKhoanNhanVien';
import InlineError from '../../components/ui/InlineError';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import Toast from '../../components/ui/Toast';
import FormTaoTaiKhoan from './tai-khoan/FormTaoTaiKhoan';
import BoLocTaiKhoan from './tai-khoan/BoLocTaiKhoan';
import BangTaiKhoan from './tai-khoan/BangTaiKhoan';
import { cacTrangThai } from './tai-khoan/giaoDienTaiKhoan';
import { boDau } from '../quan-ly/kho/giaoDienKho';
import { maNhanVien } from '../quan-ly/nhan-su/GiaoDienNhanSu';
import { Plus } from 'lucide-react';
import { dialogPrimary } from '../../components/ui/Dialog';
import ManagerSalaryDrawer from './tai-khoan/ManagerSalaryDrawer';
import ManagerOnboardingDrawer from './tai-khoan/ManagerOnboardingDrawer';

export default function TaiKhoanNhanVien({ docBanNhap }) {
  const [data, setData] = useState(null);
  const [loi, setLoi] = useState('');
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState(null);
  const [editingSalary, setEditingSalary] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [filters, setFilters] = useState({ loai: '', rap: '', lamViec: '' });
  const [dirty, setDirty] = useState(false);
  const [creatingManager, setCreatingManager] = useState(false);
  const [pending, setPending] = useState(null);
  const [toast, setToast] = useState('');
  const dismissToast = useCallback(() => setToast(''), []);
  useEffect(() => {
    const abort = new AbortController();
    goiTaiKhoan({ signal: abort.signal }).then(rows => {
      if (!abort.signal.aborted) { setData(rows); setLoi(''); }
    }).catch(error => { if (!abort.signal.aborted) setLoi(error.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [revision]);
  const keyword = boDau(query.trim());
  const base = (data ?? []).filter(n =>
    (!filters.loai || n.loaiNV === filters.loai) &&
    (!filters.rap || (filters.rap === 'chua-gan' ? !n.tenCumRap : n.tenCumRap === filters.rap)) &&
    (!filters.lamViec || n.trangThai === filters.lamViec) &&
    [maNhanVien(n.maNhanVien), n.hoTen, n.tenDangNhap ?? ''].some(value => boDau(value).includes(keyword)));
  const counts = Object.fromEntries(cacTrangThai.map(([value]) => [value, base.filter(n => !value || n.trangThaiTaiKhoan === value).length]));
  const rows = base.filter(n => !status || n.trangThaiTaiKhoan === status);
  const choice = data?.find(n => n.maNhanVien === selected);
  function chon(id) {
    if (docBanNhap.current?.busy || selected === id) return;
    if (dirty) setPending({ id });
    else { setSelected(id); setToast(''); }
  }
  return <div className="space-y-4">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">Tài khoản nhân viên</h1>
      <p className="mt-1 text-sm text-muted">Quản lý tài khoản và quyền truy cập hệ thống của nhân viên.</p></div>
      <button className={dialogPrimary + ' gap-2'} onClick={() => setCreatingManager(true)}><Plus size={17} />Thêm hồ sơ quản lý</button></header>
    <section className="min-w-0 overflow-hidden rounded-xl border border-line bg-white" aria-busy={loading}>
      <BoLocTaiKhoan query={query} onQuery={setQuery} status={status} onStatus={setStatus}
        filters={filters} onFilter={(name, value) => setFilters(old => ({ ...old, [name]: value }))}
        data={data} counts={counts} loading={loading} onReload={() => { setLoading(true); setRevision(v => v + 1); }} />
      {loi && <div className="px-4 py-3"><InlineError>{loi}</InlineError></div>}
      <BangTaiKhoan rows={rows} loading={!data && loading} error={loi} onSelect={chon} />
      <div role="status" className="border-t border-line px-4 py-3 text-xs text-muted">
        {loading && !data ? 'Đang tải hồ sơ…' : rows.length + ' nhân viên' + (rows.length !== data?.length ? ' / ' + (data?.length ?? 0) + ' hồ sơ' : '')}
      </div>
    </section>
    {choice && !editingSalary && <FormTaoTaiKhoan key={choice.maNhanVien} nhanVien={choice} docBanNhap={docBanNhap} onDirty={setDirty}
      onSalary={() => setEditingSalary(true)}
      onReload={async () => setData(await goiTaiKhoan())}
      onCancel={() => chon(null)} notification={<Toast inline message={toast} onDismiss={dismissToast} />}
      onSaved={(updated, message) => {
        setData(old => old.map(n => n.maNhanVien === updated.maNhanVien ? updated : n));
        setDirty(false);
        if (!message) setSelected(null);
        setToast(message ?? 'Đã tạo tài khoản cho ' + updated.hoTen + '.');
      }} />}
    {choice && editingSalary && <ManagerSalaryDrawer nhanVien={choice} docBanNhap={docBanNhap}
      onDismiss={() => setEditingSalary(false)} onSaved={() => { setEditingSalary(false); setToast('Đã cập nhật lương quản lý.'); }} />}
    <ConfirmDialog open={pending !== null} title="Bỏ thay đổi chưa lưu?"
      description="Thông tin tài khoản đang nhập sẽ bị bỏ khi đóng form." confirmLabel="Bỏ thay đổi" cancelLabel="Tiếp tục nhập"
      onDismiss={() => setPending(null)} onConfirm={() => { setSelected(pending.id); setDirty(false); setPending(null); setToast(''); }} />
    {!choice && <Toast message={toast} onDismiss={dismissToast} />}
    {creatingManager && <ManagerOnboardingDrawer docBanNhap={docBanNhap} onDismiss={() => setCreatingManager(false)} onDone={profile => {
      setCreatingManager(false); setQuery(''); setStatus(''); setFilters({ loai: '', rap: '', lamViec: '' });
      setData(old => [...(old ?? []).filter(person => person.maNhanVien !== profile.maNhanVien), profile]); setRevision(value => value + 1);
      setToast(profile.trangThaiTaiKhoan === 'Hoạt động' ? 'Đã lưu hồ sơ và tài khoản quản lý. Có thể phân công tại Quản lý cụm rạp.' : 'Đã lưu hồ sơ quản lý. Bạn có thể cấp tài khoản và phân công sau.');
    }} />}
  </div>;
}
