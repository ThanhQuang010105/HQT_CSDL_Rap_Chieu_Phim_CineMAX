import React, { useState } from 'react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import FormTaoTaiKhoan from './FormTaoTaiKhoan';
import ManagerProfileDrawer from './ManagerProfileDrawer';
import { goiTaiKhoan } from '../../../api/taiKhoanNhanVien';

export default function ManagerOnboardingDrawer({ docBanNhap, onDone, onDismiss, initialProfile = null }) {
  const [profile, setProfile] = useState(initialProfile);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  if (!profile) return <ManagerProfileDrawer docBanNhap={docBanNhap} onDismiss={onDismiss} onCreated={setProfile} />;
  return <>
    <FormTaoTaiKhoan nhanVien={profile} docBanNhap={docBanNhap} onDirty={setDirty} cancelLabel={profile.trangThaiTaiKhoan === 'Chưa có tài khoản' ? 'Cấp tài khoản sau' : 'Đóng'}
      intro={<p className="rounded-lg bg-canvas p-3 text-sm text-muted">Đã lưu hồ sơ <strong className="text-ink">NV-{profile.maNhanVien} · {profile.hoTen}</strong>.
        Cấp tài khoản tại đây hoặc chọn “Cấp tài khoản sau”; hồ sơ vẫn được giữ.</p>}
      onCancel={() => { if (dirty) setDiscard(true); else onDone(profile); }}
      onReload={async () => { const fresh = (await goiTaiKhoan()).find(item => item.maNhanVien === profile.maNhanVien); if (fresh) setProfile(fresh); }}
      onSaved={updated => onDone(updated)} />
    <ConfirmDialog open={discard} title="Cấp tài khoản sau?" confirmLabel="Cấp tài khoản sau"
      description="Hồ sơ quản lý đã được lưu. Chỉ bỏ thông tin đăng nhập đang nhập, không xóa hồ sơ."
      onDismiss={() => setDiscard(false)} onConfirm={() => onDone(profile)} />
  </>;
}
