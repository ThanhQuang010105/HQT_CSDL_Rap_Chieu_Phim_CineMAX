import React, { useId, useState } from 'react';
import Icon from '../../../components/Icon';
import { cacChiSo, diemTheoNgay, dinhDangNgay, dinhDangSo, dinhDangTien, nguonDoanhThu, tongSoNgay } from './duLieuDoanhThu';

const soNgayMoiTrang = 31;
const cacMoc = [0, 1, 2, 3, 4];
const cacBuoc = [1, 1.5, 2, 2.5, 3, 5, 7.5, 10];

function taoTruc(giaTriCaoNhat) {
  const [chiaCho, donVi] = giaTriCaoNhat >= 1e9 ? [1e9, 'tỷ đồng'] : giaTriCaoNhat >= 1e6 ? [1e6, 'triệu đồng']
    : giaTriCaoNhat >= 1e3 ? [1e3, 'nghìn đồng'] : [1, 'đồng'];
  const muc = (giaTriCaoNhat / chiaCho / 4) || 1;
  const bac = 10 ** Math.floor(Math.log10(muc));
  const buoc = Math.max(giaTriCaoNhat < 1e3 ? 1 : 0, (cacBuoc.find(so => so >= muc / bac) ?? 10) * bac);
  return { chiaCho, donVi, buoc, tran: 4 * buoc * chiaCho };
}

function diemDuong(diem, ma, tran) {
  return diem.map((dong, i) => [(i + 0.5) / diem.length * 100, 100 - dong[ma] / tran * 100]);
}

export function DuongDoanhThu({ diem, cacDuong, tran }) {
  return (
    <svg className="ql9-duong" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {cacDuong.map(({ ma, mau }) => {
        const toaDo = diemDuong(diem, ma, tran);
        const duong = toaDo.map(([x, y]) => x + ',' + y).join(' ');
        return <g key={ma} data-mau={mau}>
          <polygon points={toaDo[0][0] + ',100 ' + duong + ' ' + toaDo.at(-1)[0] + ',100'} />
          <polyline points={duong} vectorEffect="non-scaling-stroke" />
        </g>;
      })}
    </svg>
  );
}

export function Sparkline({ diem, chiSo }) {
  const tran = Math.max(...diem.map(dong => dong[chiSo.ma]), 1);
  if (diem.length < 2 || tran === 1 && diem.every(dong => dong[chiSo.ma] === 0)) return null;
  return <div className="ql9-sparkline"><DuongDoanhThu diem={diem} cacDuong={[chiSo]} tran={tran * 1.12} /></div>;
}

function ChuGiai({ an, onToggle }) {
  return (
    <div className="ql9-chu-giai" role="group" aria-label="Chú giải">
      {nguonDoanhThu.map(({ ma, mau, nhan }) => (
        <button type="button" key={ma} data-mau={mau} aria-pressed={!an.includes(ma)} onClick={() => onToggle(ma)}>
          <i aria-hidden="true" />{nhan}
        </button>
      ))}
    </div>
  );
}

function ngayDiem(dong) {
  const dau = dinhDangNgay(dong.ngay);
  return dong.denNgay && dong.denNgay !== dong.ngay ? dau + ' – ' + dinhDangNgay(dong.denNgay) : dau;
}

function ChiTietBieuDo({ dong, luyKe, benTrai }) {
  const muc = luyKe ? [{ nhan: 'Tích lũy', ma: 'luyKe', mau: 'luy-ke' }] : cacChiSo;
  return (
    <div className="ql9-chi-tiet" aria-hidden="true" data-ben-trai={benTrai || undefined}>
      <p>{ngayDiem(dong)}</p>
      <dl>
        {muc.map(({ nhan, ma, mau }) => (
          <div key={ma} data-mau={mau}>
            <dt><i />{nhan}</dt><dd>{dinhDangTien(dong[ma])}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const duongLuyKe = [{ ma: 'luyKe', mau: 'luy-ke' }];

export function BieuDoThoiGian({ tieuDe, diem, loai, phuDe, tranToanKy, dieuHuongTrang }) {
  const id = useId();
  const [an, setAn] = useState([]);
  const [hover, setHover] = useState(null);
  const [focus, setFocus] = useState(null);
  const [tab, setTab] = useState(0);
  const chon = hover ?? focus;
  const dangCot = loai === 'cot';
  const luyKe = loai === 'luy-ke';
  const dangHien = nguonDoanhThu.filter(({ ma }) => !an.includes(ma));
  const cacDuong = duongLuyKe;
  const tran = tranToanKy ?? Math.max(...diem.map(dong => dong.luyKe));
  const truc = taoTruc(tran);
  const soNhan = Math.min(5, diem.length);
  const viTriNhan = Array.from({ length: soNhan }, (_, i) => Math.round(i * (diem.length - 1) / Math.max(1, soNhan - 1)));

  function bamPhim(event, i) {
    const dich = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: diem.length - 1 }[event.key];
    if (event.key === 'Escape') {
      setHover(null);
      setFocus(null);
    } else if (dich !== undefined) {
      event.preventDefault();
      event.currentTarget.parentElement.children[Math.min(diem.length - 1, Math.max(0, dich))]?.focus();
    }
  }

  return (
    <section className="ql9-card ql9-bieu-do" aria-labelledby={id}>
      <header className="ql9-tieu-de-card">
        <div><h3 id={id}>{tieuDe}</h3>{phuDe && <p>{phuDe}</p>}</div>
        {dieuHuongTrang}
      </header>
      <div className="ql9-don-vi">Đơn vị: {truc.donVi}</div>
      <div className="ql9-khung">
        <div className="ql9-truc-doc" aria-hidden="true">
          {cacMoc.map(moc => <span key={moc} style={{ bottom: moc * 25 + '%' }}>{dinhDangSo.format(moc * truc.buoc)}</span>)}
        </div>
        <div className="ql9-plot">
          <div className="ql9-gridlines" aria-hidden="true">
            {cacMoc.map(moc => <span key={moc} style={{ bottom: moc * 25 + '%' }} />)}
          </div>
          {!dangCot && <DuongDoanhThu diem={diem} cacDuong={cacDuong} tran={truc.tran} />}
          <div className="ql9-diem-bieu-do" style={{ '--ql9-count': diem.length }} onPointerLeave={() => setHover(null)}>
            {diem.map((dong, i) => {
              const giaTriCot = dangHien.reduce((tong, { ma }) => tong + dong[ma], 0);
              return <button type="button" key={dong.ngay} data-active={chon === i || undefined} tabIndex={Math.min(tab, diem.length - 1) === i ? 0 : -1}
                aria-label={ngayDiem(dong) + (luyKe ? ', tích lũy ' + dinhDangTien(dong.luyKe)
                  : ', vé ' + dinhDangTien(dong.doanhThuVe) + ', dịch vụ ' + dinhDangTien(dong.doanhThuDichVu) + ', tổng ' + dinhDangTien(dong.tongDoanhThu))}
                onPointerEnter={() => setHover(i)} onFocus={() => { setHover(null); setTab(i); setFocus(i); }}
                onBlur={() => setFocus(null)} onClick={() => setFocus(i)} onKeyDown={event => bamPhim(event, i)}>
                {dangCot ? <span className="ql9-chong" aria-hidden="true">
                  <span className="ql9-nhan-cot">
                    {diem.length <= 5 && giaTriCot > 0 ? dinhDangSo.format(giaTriCot / truc.chiaCho) : ''}
                  </span>
                  <span className="ql9-chong-mau" style={{ height: giaTriCot / truc.tran * 100 + '%' }}>
                    {dangHien.toReversed().filter(({ ma }) => dong[ma] > 0).map(({ ma, mau }) =>
                      <i key={ma} data-mau={mau} style={{ flexGrow: dong[ma] }} />)}
                  </span>
                </span> : (chon === i || diem.length === 1) && cacDuong.map(({ ma, mau }) =>
                  <i key={ma} className="ql9-moc-duong" data-mau={mau} aria-hidden="true" style={{ bottom: dong[ma] / truc.tran * 100 + '%' }} />)}
              </button>;
            })}
          </div>
          {chon !== null && diem[chon] && <ChiTietBieuDo dong={diem[chon]} luyKe={luyKe} benTrai={chon >= diem.length / 2} />}
        </div>
        <div className="ql9-truc-ngang" aria-hidden="true">
          {viTriNhan.map((i, stt) => <span key={i} data-active={chon === i || undefined}
            data-an-nho={soNhan === 5 && stt % 2 === 1 || undefined}
            style={{ '--ql9-x': (i + 0.5) / diem.length * 100 + '%' }}>
            {dinhDangNgay(luyKe ? diem[i].denNgay : diem[i].ngay).slice(0, 5)}
          </span>)}
        </div>
      </div>
      {luyKe ? <p className="ql9-nhan-luy-ke" data-mau="luy-ke"><i />Tổng doanh thu cộng dồn</p>
        : <ChuGiai an={an} onToggle={ma => setAn(cu => cu.includes(ma) ? cu.filter(item => item !== ma) : [...cu, ma])} />}
    </section>
  );
}

export default function BieuDoDoanhThu({ baoCao }) {
  const [trang, setTrang] = useState(0);
  const soTrang = Math.ceil(tongSoNgay(baoCao) / soNgayMoiTrang);
  const diem = diemTheoNgay(baoCao, trang, soNgayMoiTrang);
  const tran = baoCao.chiTietTheoNgay.reduce((max, dong) => Math.max(max, dong.tongDoanhThu), 0);
  const phuDe = [diem[0].ngay, diem.at(-1).ngay].map(ngay => dinhDangNgay(ngay).slice(0, 5)).filter((ngay, i, ds) => i === 0 || ngay !== ds[0]).join(' – ');
  const dieuHuong = soTrang > 1 && (
    <div className="ql9-dieu-huong">
      <button type="button" aria-label="Xem các ngày trước" aria-disabled={trang === 0} onClick={() => trang > 0 && setTrang(trang - 1)}>
        <Icon name="chevronDown" className="h-4 w-4 rotate-90" />
      </button>
      <button type="button" aria-label="Xem các ngày sau" aria-disabled={trang === soTrang - 1} onClick={() => trang < soTrang - 1 && setTrang(trang + 1)}>
        <Icon name="chevronDown" className="h-4 w-4 -rotate-90" />
      </button>
    </div>
  );
  const tieuDe = 'Doanh thu theo ngày';
  // Giữ focus ở nút điều hướng khi chuyển nhóm ngày.
  return <BieuDoThoiGian tieuDe={tieuDe} loai="cot" diem={diem} phuDe={phuDe} tranToanKy={tran} dieuHuongTrang={dieuHuong} />;
}
