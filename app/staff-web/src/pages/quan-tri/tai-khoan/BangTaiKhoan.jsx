import React from 'react';
import TenNhanVien from './TenNhanVien';
import Icon from '../../../components/Icon';
import SkeletonDanhMuc from '../../quan-ly/danh-muc/SkeletonDanhMuc';
import { maNhanVien } from '../../quan-ly/nhan-su/GiaoDienNhanSu';
import { chuVietTat, mauTrangThai, nhanTrangThai } from './giaoDienTaiKhoan';

export default function BangTaiKhoan({ rows, loading, onSelect, error }) {
  return <div className="kho-bang-scroll max-h-[calc(100dvh-350px)] min-h-48 overflow-auto overscroll-contain">
    <table className="w-full min-w-[960px] table-fixed text-left text-sm">
      <caption className="sr-only">Nhân viên và trạng thái tài khoản đăng nhập</caption>
      <colgroup><col className="w-20" /><col /><col className="w-[120px]" /><col className="w-[140px]" />
        <col className="w-[130px]" /><col className="w-[160px]" /><col className="w-[145px]" /></colgroup>
      <thead className="sticky top-0 z-[1] bg-canvas text-xs text-muted">
        <tr>{['Mã NV', 'Nhân viên', 'Loại nhân viên', 'Cụm rạp', 'Tên đăng nhập', 'Trạng thái tài khoản', 'Thao tác'].map(t =>
          <th key={t} className="h-10 whitespace-nowrap px-3 font-medium">{t}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-line">
        {loading ? <SkeletonDanhMuc cot={['ma', 'ten', 'loai', 'rap', 'taiKhoan', 'trangThai', 'thaoTac']} soDong={8} />
          : rows?.map(n => {
            const chuaCo = n.trangThaiTaiKhoan === 'Chưa có tài khoản';
            const nghiViec = n.trangThai === 'Nghỉ việc';
            return <tr key={n.maNhanVien} className="h-14 transition-colors hover:bg-canvas/70">
              <td className="px-3 text-xs text-muted">{maNhanVien(n.maNhanVien)}</td>
              <td className="px-3"><div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface text-[11px] font-semibold text-muted">{chuVietTat(n.hoTen)}</span>
                <div className="min-w-0"><TenNhanVien ten={n.hoTen} />
                  {nghiViec && <span className="block text-[11px] text-muted">Đã nghỉ việc</span>}</div>
              </div></td>
              <td className="px-3"><span className="block truncate" title={n.loaiNV}>{n.loaiNV}</span></td>
              <td className="px-3 text-xs text-muted"><span className="block truncate" title={n.tenCumRap ?? 'Chưa gán cụm'}>{n.tenCumRap ?? 'Chưa gán cụm'}</span></td>
              <td className="px-3"><span className="block truncate text-xs" title={n.tenDangNhap ?? 'Chưa cấp tài khoản'}>{n.tenDangNhap ?? '—'}</span></td>
              <td className="px-3"><span className={'inline-flex items-center gap-2 whitespace-nowrap text-xs font-medium ' + mauTrangThai[n.trangThaiTaiKhoan]}>
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />{nhanTrangThai[n.trangThaiTaiKhoan]}</span></td>
              <td className="px-3"><button type="button" onClick={() => onSelect(n.maNhanVien)}
                disabled={chuaCo && nghiViec} title={chuaCo && nghiViec ? 'Không cấp tài khoản cho nhân viên đã nghỉ việc' : undefined}
                aria-label={(chuaCo ? 'Tạo tài khoản cho ' : 'Quản lý tài khoản của ') + n.hoTen}
                className="inline-flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-medium text-ink transition-colors hover:bg-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:cursor-not-allowed disabled:text-muted">
                <Icon name={chuaCo ? 'key' : 'sliders'} className="h-3.5 w-3.5 shrink-0" />{chuaCo ? 'Tạo tài khoản' : 'Quản lý'}
              </button></td>
            </tr>;
          })}
        {!loading && !rows?.length && <tr><td colSpan={7} className="p-12 text-center">
          <Icon name="search" className="mx-auto mb-3 h-6 w-6 text-muted" />
          <p className="font-medium">{error ? 'Chưa tải được danh sách' : 'Không tìm thấy nhân viên'}</p>
          <p className="mt-1 text-xs text-muted">{error ? 'Vui lòng thử tải lại dữ liệu.' : 'Thử đổi từ khóa hoặc bộ lọc để tìm hồ sơ phù hợp.'}</p>
        </td></tr>}
      </tbody>
    </table>
  </div>;
}
