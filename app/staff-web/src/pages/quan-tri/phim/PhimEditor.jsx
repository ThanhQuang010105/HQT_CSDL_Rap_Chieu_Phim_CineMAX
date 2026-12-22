import React, { useRef, useState } from 'react';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import InlineError from '../../../components/ui/InlineError';
import { dialogPrimary, dialogSecondary } from '../../../components/ui/Dialog';
import useUnsavedChanges from '../../../components/ui/useUnsavedChanges';
import { PosterInput, TrailerPreview } from './PhimMedia';
import { goiPhim, idTrailer, nhanCongBo, taiPoster } from './phimApi';

const groups = [
  ['Thông tin cơ bản và phát hành', [
    ['tenPhim', 'Tên phim', { required: true, maxLength: 200 }],
    ['tenGoc', 'Tên phim gốc', { maxLength: 200 }],
    ['thoiLuong', 'Thời lượng (phút)', { type: 'number', required: true, min: 1, max: 1440, step: 1 }],
    ['gioiHanTuoi', 'Phân loại độ tuổi'],
    ['ngayKhoiChieu', 'Ngày khởi chiếu dự kiến', { type: 'date' }],
  ]],
  ['Nội dung và sản xuất', [
    ['theLoai', 'Thể loại (cách nhau bằng dấu phẩy)', { maxLength: 100 }],
    ['daoDien', 'Đạo diễn', { maxLength: 100 }],
    ['quocGia', 'Quốc gia sản xuất', { maxLength: 200 }],
    ['ngonNgu', 'Ngôn ngữ gốc', { maxLength: 200 }],
    ['dienVien', 'Diễn viên', { maxLength: 10000, rows: 2 }],
    ['moTa', 'Tóm tắt nội dung', { maxLength: 20000, rows: 5 }],
  ]],
];

function khoiTao(item) {
  const values = Object.fromEntries(groups.flatMap(([, fields]) =>
    fields.map(([key]) => [key, item?.[key] ?? (key === 'gioiHanTuoi' ? 0 : '')])));
  return { ...values, linkTrailer: item?.linkTrailer ?? '', choPhepCongBo: item?.choPhepCongBo ?? false,
    ngayCongBo: item?.ngayCongBo?.slice(0, 16) ?? '' };
}

export default function PhimEditor({ item, docBanNhap, onCancel, onSaved, onReload }) {
  const [form, setForm] = useState(() => khoiTao(item));
  const [baseline, setBaseline] = useState(form);
  const [saved, setSaved] = useState(item);
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [key] = useState(() => crypto.randomUUID());
  const saving = useRef(false);
  const formChanged = JSON.stringify(form) !== JSON.stringify(baseline);
  const dirty = formChanged || !!file;
  useUnsavedChanges(docBanNhap, { hasDraft: dirty, busy, title: 'Phim có thay đổi chưa lưu',
    description: 'Các thay đổi chưa lưu sẽ bị bỏ.', cancelLabel: 'Tiếp tục chỉnh sửa' });

  const change = (field, value) => setForm(current => ({ ...current, [field]: value }));
  const bind = field => ({ name: field, value: form[field], onChange: event => change(field, event.target.value) });
  function fieldError(field) {
    const entry = Object.entries(error?.fields ?? {}).find(([name]) => name.toLowerCase() === field.toLowerCase());
    return entry && <p className="text-xs text-danger" role="alert">{entry[1].join(' ')}</p>;
  }
  function ask(action) {
    if (dirty) setConfirm(() => action);
    else action();
  }

  async function save(event) {
    event.preventDefault();
    if (saving.current) return;
    const fields = {};
    if (!form.tenPhim.trim()) fields.tenPhim = ['Nhập tên phim.'];
    if (form.linkTrailer && !idTrailer(form.linkTrailer)) fields.linkTrailer = ['Nhập URL video YouTube hợp lệ.'];
    if (form.choPhepCongBo && !form.ngayKhoiChieu) fields.ngayKhoiChieu = ['Nhập ngày khởi chiếu trước khi công bố.'];
    if (form.choPhepCongBo && !form.ngayCongBo) fields.ngayCongBo = ['Chọn ngày giờ công bố.'];
    if (Object.keys(fields).length) { setError({ fields }); return; }

    saving.current = true;
    setBusy(true);
    setError(null);
    let current = saved;
    try {
      if (!current || formChanged) {
        const data = { ...form, thoiLuong: Number(form.thoiLuong), gioiHanTuoi: Number(form.gioiHanTuoi),
          ngayKhoiChieu: form.ngayKhoiChieu || null, ngayCongBo: form.choPhepCongBo ? form.ngayCongBo : null,
          phienBan: current?.phienBan, khoaTao: key };
        const result = await goiPhim(current ? '/' + current.maPhim : '', { method: current ? 'PUT' : 'POST', data });
        current = { ...current, ...result };
        setSaved(current);
        setBaseline(form);
      }
      if (file) {
        setProgress(0);
        try {
          await taiPoster(current.maPhim, current.phienBan, file, setProgress);
        } catch (uploadError) {
          uploadError.message = 'Thông tin phim đã được lưu. Poster chưa cập nhật. ' + uploadError.message;
          throw uploadError;
        }
      }
      onSaved(current.maPhim);
    } catch (failure) { setError(failure); }
    finally {
      saving.current = false;
      setProgress(null);
      setBusy(false);
    }
  }

  return <>
    <form onSubmit={save} className="movie-editor">
      <header><h1 className="text-xl font-semibold">{saved ? 'Chỉnh sửa phim' : 'Thêm phim'}</h1>
        {saved && <p className="text-sm text-muted">Mã phim {saved.maPhim}</p>}</header>
      {error?.message && <InlineError>{error.message}
        {error.status === 409 && saved && <button type="button" className={dialogSecondary + ' ml-2'} onClick={() => ask(() => onReload(saved.maPhim))}>Tải lại thông tin phim</button>}
      </InlineError>}
      <fieldset disabled={busy} className="movie-editor-columns">
        <div className="space-y-4">
          {groups.map(([title, fields]) => <section className="movie-panel" key={title}>
            <h2>{title}</h2>
            <div className="movie-fields">{fields.map(([field, label, props = {}]) => <label key={field}
              className={props.rows || field === 'tenPhim' ? 'movie-field-wide' : ''}>
              {label}
              {field === 'gioiHanTuoi' ? <select {...bind(field)}>{[0, 13, 16, 18].map(age =>
                <option key={age} value={age}>{age ? 'T' + age : 'P'}</option>)}</select>
                : props.rows ? <textarea {...props} {...bind(field)} /> : <input {...props} {...bind(field)} />}
              {fieldError(field)}
            </label>)}</div>
          </section>)}
        </div>
        <div className="space-y-4">
          <section className="movie-panel"><h2>Poster phim</h2>
            <PosterInput item={saved} file={file} setFile={setFile} busy={busy} progress={progress} />
          </section>
          <section className="movie-panel space-y-3"><h2>Trailer</h2>
            <label>URL YouTube<input {...bind('linkTrailer')} type="url" maxLength={2048} />
              {fieldError('linkTrailer')}</label>
            <TrailerPreview link={form.linkTrailer} />
          </section>
          <section className="movie-panel space-y-3"><h2>Công bố phim</h2>
            <p className="text-sm">{saved?.dangSuDung === false ? 'Ngừng sử dụng' : 'Đang sử dụng'} · {nhanCongBo[saved?.trangThaiCongBo ?? 0]}</p>
            <label className="movie-toggle"><input type="checkbox" role="switch" checked={form.choPhepCongBo}
              disabled={saved?.dangSuDung === false}
              onChange={event => change('choPhepCongBo', event.target.checked)} /> Cho phép công bố</label>
            {form.choPhepCongBo && <label>Ngày và giờ công bố (giờ Việt Nam)
              <input {...bind('ngayCongBo')} type="datetime-local" />{fieldError('ngayCongBo')}</label>}
          </section>
        </div>
      </fieldset>
      <footer className="movie-editor-footer">
        <button type="button" className={dialogSecondary} disabled={busy} onClick={() => ask(onCancel)}>Hủy</button>
        <button className={dialogPrimary} disabled={busy || (!!saved && !dirty)} aria-busy={busy}>
          {busy ? 'Đang lưu…' : 'Lưu phim'}
        </button>
      </footer>
    </form>
    <ConfirmDialog open={!!confirm} title="Phim có thay đổi chưa lưu" description="Các thay đổi chưa lưu sẽ bị bỏ."
      confirmLabel="Bỏ thay đổi" cancelLabel="Tiếp tục chỉnh sửa" onDismiss={() => setConfirm(null)}
      onConfirm={() => { const action = confirm; setConfirm(null); action?.(); }} />
  </>;
}
