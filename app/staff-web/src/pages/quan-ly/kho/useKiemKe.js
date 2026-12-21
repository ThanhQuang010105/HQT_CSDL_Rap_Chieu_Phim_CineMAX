import { useEffect, useRef, useState } from 'react';
import { docKhoKiemKe, luuKiemKe } from '../../../api/kho';
import { hopLe } from '../soLuongNhapKho';

export default function useKiemKe(onDaLuu) {
  const [lanTai, setLanTai] = useState(0);
  const [ketQua, setKetQua] = useState(null);
  const [banNhap, setBanNhap] = useState({});
  const [loiLuu, setLoiLuu] = useState(null);
  const [canTaiLai, setCanTaiLai] = useState(false);
  const [dangLuu, setDangLuu] = useState(false);
  const dangGui = useRef(false);

  useEffect(() => {
    if (lanTai === 0) return;
    const controller = new AbortController();
    const batDau = performance.now();
    let henGio;
    docKhoKiemKe(controller.signal).then(cacMon => {
      if (controller.signal.aborted) return;
      henGio = window.setTimeout(() => {
        setKetQua({ lanTai, cacMon });
        setCanTaiLai(false);
        setLoiLuu(null);
      }, Math.max(0, 500 - (performance.now() - batDau)));
    }).catch(error => {
      if (controller.signal.aborted) return;
      setKetQua({ lanTai, loiTai: error.status ? error.message : 'Chưa tải được danh sách kiểm kê. Kiểm tra kết nối rồi thử lại.' });
    });
    return () => {
      controller.abort();
      window.clearTimeout(henGio);
    };
  }, [lanTai]);

  const taiLai = () => setLanTai(lan => lan + 1);
  const dangTai = ketQua?.lanTai !== lanTai;
  const loiTai = dangTai ? null : ketQua.loiTai;
  const cacMon = ketQua?.cacMon ?? [];
  const cacDong = cacMon.filter(mon => banNhap[mon.maSanPham]).map(mon => {
    const nhap = banNhap[mon.maSanPham];
    const canDoiChieu = nhap.phienBan !== mon.phienBan;
    const hopLeSoDem = !canDoiChieu && hopLe(nhap.giaTri);
    return {
      mon, nhap, hopLeSoDem,
      canDoiChieu,
      soDemMoi: canDoiChieu && nhap.demLai?.phienBan === mon.phienBan ? nhap.demLai.giaTri : '',
      chenhLech: hopLeSoDem ? Number(nhap.giaTri) - mon.soLuongTon : null,
    };
  });
  const idsCoTon = new Set(cacMon.map(mon => String(mon.maSanPham)));
  const dongThieu = Object.entries(banNhap).filter(([id]) => !idsCoTon.has(id));
  const soHopLe = cacDong.filter(dong => dong.hopLeSoDem).length;
  const soChenhLech = cacDong.filter(dong => dong.chenhLech !== null && dong.chenhLech !== 0).length;
  const soCanDoiChieu = cacDong.filter(dong => dong.canDoiChieu).length;
  const coTheLuu = !dangTai && !loiTai && !dangLuu && !canTaiLai && !dongThieu.length &&
    soHopLe > 0 && soHopLe === cacDong.length && soCanDoiChieu === 0;

  function suaSoDem(mon, giaTri) {
    setBanNhap(cu => {
      const moi = { ...cu };
      const nhap = cu[mon.maSanPham];
      if (nhap && nhap.phienBan !== mon.phienBan) {
        moi[mon.maSanPham] = { ...nhap, demLai: { phienBan: mon.phienBan, giaTri } };
      } else if (giaTri === '') delete moi[mon.maSanPham];
      else moi[mon.maSanPham] = {
        phienBan: mon.phienBan, soLuongTon: mon.soLuongTon, ghiChu: '',
        ...nhap, giaTri,
      };
      return moi;
    });
    if (!canTaiLai) setLoiLuu(null);
  }

  function xacNhanDemLai(mon) {
    setBanNhap(cu => {
      const nhap = cu[mon.maSanPham];
      const demLai = nhap?.demLai;
      if (demLai?.phienBan !== mon.phienBan || !hopLe(demLai.giaTri)) return cu;
      return { ...cu, [mon.maSanPham]: {
        phienBan: mon.phienBan, soLuongTon: mon.soLuongTon, giaTri: demLai.giaTri, ghiChu: nhap.ghiChu,
      } };
    });
  }

  function capNhatDong(maSanPham, thayDoi) {
    setBanNhap(cu => ({ ...cu, [maSanPham]: { ...cu[maSanPham], ...thayDoi } }));
  }

  function boDongThieu() {
    setBanNhap(cu => Object.fromEntries(Object.entries(cu).filter(([id]) => idsCoTon.has(id))));
  }

  async function luu() {
    if (!coTheLuu || dangGui.current) return;
    dangGui.current = true;
    setDangLuu(true);
    setLoiLuu(null);
    try {
      const ketQuaLuu = await luuKiemKe(cacDong.map(({ mon, nhap, chenhLech }) => ({
        maSanPham: mon.maSanPham,
        soLuongThucTe: Number(nhap.giaTri),
        phienBan: nhap.phienBan,
        ghiChu: chenhLech === 0 ? null : nhap.ghiChu.trim() || null,
      })));
      setBanNhap({});
      taiLai();
      onDaLuu(ketQuaLuu);
    } catch (error) {
      const chuaRoKetQua = !error.status || error.status >= 500;
      setCanTaiLai(chuaRoKetQua || ['TON_DA_THAY_DOI', 'CON_DON_CHUA_GIAO'].includes(error.maKetQua));
      if (error.maKetQua === 'CON_DON_CHUA_GIAO') setBanNhap({});
      setLoiLuu(chuaRoKetQua
        ? 'Chưa xác nhận được kết quả lưu. Tải lại tồn kho để kiểm tra trước khi gửi lại.'
        : error.message);
    } finally {
      dangGui.current = false;
      setDangLuu(false);
    }
  }

  return {
    cacMon, cacDong, dongThieu, banNhap, soHopLe, soChenhLech, soCanDoiChieu,
    dangTai, loiTai, loiLuu, canTaiLai, dangLuu, coTheLuu,
    taiLai, suaSoDem, xacNhanDemLai, capNhatDong, boDongThieu, luu,
  };
}
