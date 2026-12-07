import React, { useId, useState } from 'react';
import Icon from '../../../components/Icon';
import BieuDoDoanhThu, { BieuDoThoiGian, Sparkline } from './BieuDoDoanhThu';
import { cacChiSo, chuoiDoanhThu, dinhDangNgay, dinhDangThayDoi, dinhDangTien, nguonDoanhThu, tongDoanhThu, tongSoNgay, tinhKyTruoc, tyTrong } from './duLieuDoanhThu';

function SoSanhKy({ hienTai, truoc }) {
  if (truoc === undefined) return <span className="ql9-thay-doi">Đang tải kỳ trước…</span>;
  if (truoc === null) return <span className="ql9-thay-doi">Kỳ trước chưa khả dụng</span>;
  if (truoc === 0) return <span className="ql9-thay-doi">Kỳ trước: 0 đ</span>;
  const chenhlech = (hienTai - truoc) / truoc;
  const huong = Math.sign(chenhlech);
  return (
    <span className="ql9-thay-doi" data-huong={huong} title={'Doanh thu kỳ trước: ' + dinhDangTien(truoc)}>
      {huong !== 0 && <Icon name={huong > 0 ? 'arrowUp' : 'arrowDown'} className="h-3.5 w-3.5" />}
      {huong === 0 ? 'Không đổi' : dinhDangThayDoi(chenhlech)}
    </span>
  );
}

function TongQuan({ baoCao, doiChieu, diem, soNgay }) {
  const { tongQuan, tuNgay, denNgay } = baoCao;
  const kyTruoc = doiChieu?.ky ?? tinhKyTruoc(baoCao);
  const khoangSoSanh = kyTruoc && dinhDangNgay(kyTruoc.tuNgay) + ' – ' + dinhDangNgay(kyTruoc.denNgay);
  const khoangDangXem = [tuNgay, denNgay].filter((ngay, i) => i === 0 || ngay !== tuNgay)
    .map(ngay => dinhDangNgay(ngay).slice(0, 5)).join(' – ');
  return (
    <section className="ql9-tong-quan" aria-label="Chỉ số doanh thu">
      {[tongDoanhThu, ...nguonDoanhThu].map(chiSo => {
        const { ma, mau, nhan, icon } = chiSo;
        const laTong = ma === 'tongDoanhThu';
        const truoc = !kyTruoc || (doiChieu && !doiChieu.tongQuan) ? null : doiChieu?.tongQuan[ma];
        return <article className="ql9-card ql9-kpi" key={ma} data-mau={mau}>
          <header><h3>{nhan}</h3><span><Icon name={icon} /></span></header>
          <p className="ql9-gia-tri" data-chiso={ma}>{dinhDangTien(tongQuan[ma])}</p>
          <div className="ql9-kpi-phu">
            <div>
              <SoSanhKy hienTai={tongQuan[ma]} truoc={truoc} />
              {laTong ? <p>{khoangDangXem}{soNgay > 1 && ' · ' + soNgay + ' ngày'}</p>
                : <p>{tyTrong(tongQuan[ma], tongQuan.tongDoanhThu)} tổng doanh thu</p>}
            </div>
            {laTong && <Sparkline diem={diem} chiSo={chiSo} />}
          </div>
        </article>;
      })}
      {kyTruoc && <p className="ql9-ky-so-sanh">
        So với kỳ liền trước <span>{khoangSoSanh}</span> ({soNgay} ngày)
      </p>}
    </section>
  );
}

function TopDoanhThu({ tieuDe, phuDe, cacMuc, ghiChu, thieuDuLieu }) {
  const id = useId();
  const caoNhat = cacMuc[0]?.doanhThu;
  return (
    <section className="ql9-card ql9-top" aria-labelledby={id}>
      <header className="ql9-tieu-de-card"><div><h3 id={id}>{tieuDe}</h3><p>{phuDe}</p></div></header>
      {caoNhat > 0 ? <ol>
        {cacMuc.map(({ loai, ma, ten, doanhThu }, i) => (
          <li key={loai + ma}>
            <div>
              <span title={ten}>{ten}{loai === 'Combo' && !/^combo\b/i.test(ten) && <small>Combo</small>}</span>
              <strong>{dinhDangTien(doanhThu)}</strong>
            </div>
            <span className="ql9-top-thanh" aria-hidden="true">
              <i data-dau={i === 0 || undefined} style={{ width: doanhThu / caoNhat * 100 + '%' }} />
            </span>
          </li>
        ))}
      </ol> : <p className="ql9-top-trong">{thieuDuLieu ? 'Chưa có chi tiết để xếp hạng.' : 'Chưa phát sinh doanh thu trong kỳ.'}</p>}
      {ghiChu && <p className="ql9-top-ghi-chu">{ghiChu}</p>}
    </section>
  );
}
function CoCauDoanhThu({ tongQuan }) {
  const id = useId();
  const [hover, setHover] = useState(null);
  const [focus, setFocus] = useState(null);
  const [chon, setChon] = useState(null);
  const muc = hover ?? focus ?? chon;
  const tong = tongQuan.tongDoanhThu;
  const tiLeVe = tong ? 100 * tongQuan.doanhThuVe / tong : 0;
  const hienTai = nguonDoanhThu.find(({ ma }) => ma === (muc ?? (tiLeVe >= 50 ? 'doanhThuVe' : 'doanhThuDichVu')));
  return (
    <section className="ql9-card ql9-co-cau" aria-labelledby={id}>
      <header className="ql9-tieu-de-card"><div><h3 id={id}>Cơ cấu doanh thu</h3><p>Tỷ trọng theo nguồn</p></div></header>
      <div className="ql9-donut">
        <svg viewBox="0 0 120 120" aria-hidden="true" onPointerLeave={() => setHover(null)}>
          <circle cx="60" cy="60" r="49" fill="none" stroke="#f0f2f5" strokeWidth="14" />
          {nguonDoanhThu.map(({ ma, mau }, i) => {
            const dai = i === 0 ? tiLeVe : 100 - tiLeVe;
            return tong > 0 && dai > 0 && <circle key={ma} cx="60" cy="60" r="49" data-mau={mau} fill="none"
              data-giam-nhan={Boolean(muc && muc !== ma) || undefined} onPointerEnter={() => setHover(ma)}
              transform="rotate(-90 60 60)" strokeWidth="14" pathLength="100" strokeDasharray={dai + ' ' + (100 - dai)}
              strokeDashoffset={i ? -tiLeVe : 0} />;
          })}
        </svg>
        <div className="ql9-donut-tam" aria-hidden="true">
          <strong>{tyTrong(tongQuan[hienTai.ma], tong)}</strong>
          <span>{hienTai.nhan}</span>
        </div>
        {muc && <div className="ql9-donut-tip" aria-hidden="true">{dinhDangTien(tongQuan[muc])} · {tyTrong(tongQuan[muc], tong)}</div>}
      </div>
      <div className="ql9-donut-chu-giai" aria-label="Chú giải cơ cấu" role="group" onPointerLeave={() => setHover(null)}>
        {nguonDoanhThu.map(({ nhan, ma, mau }) => <button type="button" key={ma} data-mau={mau}
          aria-label={nhan + ', ' + dinhDangTien(tongQuan[ma]) + ', ' + tyTrong(tongQuan[ma], tong)}
          aria-pressed={chon === ma} onPointerEnter={() => setHover(ma)} onFocus={() => { setHover(null); setFocus(ma); }} onBlur={() => setFocus(null)}
          onKeyDown={event => { if (event.key === 'Escape') { setHover(null); setFocus(null); setChon(null); } }}
          onClick={() => setChon(chon === ma ? null : ma)}>
          <span><i />{nhan}</span><strong>{tyTrong(tongQuan[ma], tong)}</strong>
          <small>{dinhDangTien(tongQuan[ma])}</small>
        </button>)}
      </div>
    </section>
  );
}

function ChiSoNoiBat({ baoCao, soNgay }) {
  const { chiTietTheoNgay, tongQuan } = baoCao;
  const caoNhat = chiTietTheoNgay.reduce((cao, dong) => dong.tongDoanhThu > cao.tongDoanhThu ? dong : cao);
  const { doanhThuVe, doanhThuDichVu } = tongQuan;
  const nguonChinh = doanhThuVe === doanhThuDichVu ? 'Vé và dịch vụ ngang nhau' : doanhThuVe > doanhThuDichVu
    ? 'Vé · ' + tyTrong(doanhThuVe, tongQuan.tongDoanhThu) : 'Dịch vụ · ' + tyTrong(doanhThuDichVu, tongQuan.tongDoanhThu);
  const cacMuc = [
    ['Doanh thu trung bình/ngày', dinhDangTien(tongQuan.tongDoanhThu / soNgay), 'bars'],
    ['Ngày có doanh thu cao nhất', dinhDangNgay(caoNhat.ngay), 'calendar'],
    ['Doanh thu cao nhất', dinhDangTien(caoNhat.tongDoanhThu), 'arrowUp'],
    ['Nguồn doanh thu lớn nhất', nguonChinh, 'cash'],
    ['Ngày phát sinh doanh thu', chiTietTheoNgay.filter(dong => dong.tongDoanhThu > 0).length + '/' + soNgay + ' ngày', 'receipt'],
  ];
  return (
    <section className="ql9-card ql9-noi-bat" aria-labelledby="ql9-noi-bat">
      <header className="ql9-tieu-de-card"><div><h3 id="ql9-noi-bat">Chỉ số nổi bật</h3><p>Tính theo kỳ báo cáo</p></div></header>
      <dl>
        {cacMuc.map(([nhan, giaTri, icon]) => <div key={nhan}>
          <dt><Icon name={icon} />{nhan}</dt><dd>{giaTri}</dd>
        </div>)}
      </dl>
    </section>
  );
}

function BangDoanhThu({ baoCao }) {
  const [sapXep, setSapXep] = useState({ cot: 'ngay', tang: true });
  const { cot, tang } = sapXep;
  const cacDong = baoCao.chiTietTheoNgay.toSorted((a, b) => {
    const chenhlech = cot === 'ngay' ? a.ngay.localeCompare(b.ngay) : a[cot] - b[cot];
    return (tang ? 1 : -1) * chenhlech;
  });
  function cotSapXep(ma, nhan) {
    return <th scope="col" aria-sort={cot === ma ? tang ? 'ascending' : 'descending' : 'none'}>
      <button type="button" onClick={() => setSapXep({ cot: ma, tang: cot === ma ? !tang : ma === 'ngay' })}>
        {nhan}<Icon name={cot === ma ? tang ? 'arrowUp' : 'arrowDown' : 'sort'} className="h-3.5 w-3.5" />
      </button>
    </th>;
  }
  return (
    <section className="ql9-card ql9-bang" aria-labelledby="ql9-chi-tiet-ngay">
      <header className="ql9-tieu-de-card">
        <div><h3 id="ql9-chi-tiet-ngay">Chi tiết doanh thu</h3><p>Theo ngày phát sinh doanh thu</p></div>
        <span className="ql9-so-dong">{cacDong.length} dòng</span>
      </header>
      <div className="ql9-bang-cuon" tabIndex={0} role="region" aria-label="Bảng chi tiết doanh thu">
        <table aria-labelledby="ql9-chi-tiet-ngay">
          <thead><tr>
            {cotSapXep('ngay', 'Ngày')}
            {nguonDoanhThu.map(({ nhan, ma }) => <th key={ma} scope="col">{nhan}</th>)}
            {cotSapXep('tongDoanhThu', 'Tổng doanh thu')}
          </tr></thead>
          <tbody>
            {cacDong.map(dong => <tr key={dong.ngay}>
              <th scope="row">{dinhDangNgay(dong.ngay)}</th>
              {cacChiSo.map(({ ma }) => <td key={ma}>{dinhDangTien(dong[ma])}</td>)}
            </tr>)}
          </tbody>
          <tfoot><tr>
            <th scope="row">Tổng cộng</th>
            {cacChiSo.map(({ ma }) => <td key={ma}>{dinhDangTien(baoCao.tongQuan[ma])}</td>)}
          </tr></tfoot>
        </table>
      </div>
    </section>
  );
}

export function SkeletonDoanhThu() {
  return (
    <div role="status">
      <span className="sr-only">Đang tải báo cáo doanh thu…</span>
      <div className="ql9-luoi ql9-skeleton" aria-hidden="true">
        <div className="ql9-tong-quan"><div className="ql9-card" /><div className="ql9-card" /><div className="ql9-card" /></div>
        <div className="ql9-hang-bieu-do"><div className="ql9-card" /><div className="ql9-card" /><div className="ql9-card" /></div>
      </div>
    </div>
  );
}

export default function KetQuaDoanhThu({ baoCao, doiChieu }) {
  const coDoanhThu = baoCao.tongQuan.tongDoanhThu > 0;
  const soNgay = tongSoNgay(baoCao);
  const { diem, buoc } = chuoiDoanhThu(baoCao);
  const xepHang = baoCao.xepHang;
  return (
    <div className="ql9-luoi ql9-ket-qua">
      <TongQuan baoCao={baoCao} doiChieu={doiChieu} diem={diem} soNgay={soNgay} />
      {coDoanhThu ? <>
        <div className="ql9-hang-bieu-do">
          <BieuDoDoanhThu baoCao={baoCao} />
          <BieuDoThoiGian tieuDe="Doanh thu tích lũy" phuDe={buoc === 1 ? 'Tổng cộng dồn theo ngày' : 'Cộng dồn cuối mỗi nhóm ' + buoc + ' ngày'}
            loai="luy-ke" diem={diem} />
          <CoCauDoanhThu tongQuan={baoCao.tongQuan} />
        </div>
        {xepHang && <div className="ql9-hang-xep-hang">
          <TopDoanhThu tieuDe="Top phim theo doanh thu" phuDe="Doanh thu vé · Tối đa 5 phim" cacMuc={xepHang.topPhim} />
          <TopDoanhThu tieuDe="Top dịch vụ theo doanh thu" phuDe="Doanh thu món lẻ và combo" cacMuc={xepHang.topDichVu}
            thieuDuLieu={xepHang.doanhThuDichVuChuaPhanBo > 0}
            ghiChu={xepHang.doanhThuDichVuChuaPhanBo > 0
              ? dinhDangTien(xepHang.doanhThuDichVuChuaPhanBo) + ' chưa xếp hạng do hóa đơn thiếu chi tiết món.' : ''} />
        </div>}
        <div className="ql9-hang-chi-tiet"><ChiSoNoiBat baoCao={baoCao} soNgay={soNgay} /><BangDoanhThu baoCao={baoCao} /></div>
      </> : <>
        <section className="ql9-card ql9-trong" role="status">
          <span><Icon name="bars" className="h-5 w-5" /></span>
          <h3>Chưa có doanh thu trong kỳ này</h3>
          <p>Chọn kỳ khác để xem các giao dịch đã thu tiền.</p>
        </section>
      </>}
      {!baoCao.daTruHoanTien && <p className="ql9-ghi-chu">Số liệu phản ánh tiền đã thu trước hoàn tiền.</p>}
    </div>
  );
}
