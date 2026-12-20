using CineMax.Api.Modules.DatVe.Repositories;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve")]
public sealed class DanhMucKhachController : ControllerBase
{
    [HttpGet("phim")]
    public async Task<IActionResult> Phim(CancellationToken ct) =>
        Ok(await DanhMucKhachRepository.PhimAsync(null, ct));

    [HttpGet("phim/{maPhim:int}")]
    public async Task<IActionResult> ChiTiet(int maPhim, CancellationToken ct) =>
        (await DanhMucKhachRepository.PhimAsync(maPhim, ct)).SingleOrDefault() is { } phim ? Ok(phim) : NotFound();

    [HttpGet("mon-rieng/rap")]
    public async Task<IActionResult> Rap(CancellationToken ct) =>
        Ok(await DanhMucKhachRepository.RapAsync(ct));

    [HttpGet("rap/{maCumRap:int:min(1)}")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> ChiTietRap(int maCumRap, CancellationToken ct) =>
        await DanhMucKhachRepository.ChiTietRapAsync(maCumRap, ct) is { Length: > 0 } json
            ? Content(json, "application/json") : NotFound(new { message = "Rạp không tồn tại hoặc hiện chưa hoạt động." });

    [HttpGet("mon-rieng/rap/{maCumRap:int}")]
    public async Task<IActionResult> Mon(int maCumRap, CancellationToken ct)
    {
        var ds = await DichVuKemVeRepository.DocTheoRapAsync(maCumRap, ct);
        if (ds.MaKetQua != "OK") return NotFound();
        return Ok(new { ds.MaCumRap, ds.TenCumRap, choPhepDat = false,
            danhSachMon = ds.DanhSachMon.Select(m => new {
                m.MaSanPham, m.MaCombo, m.Ten, m.DonGia, m.DonViTinh, m.LoaiSanPham, m.SoLuongCoTheBan, m.ObjectKey,
                thanhPhan = m.ThanhPhan.Select(p => new { p.MaSanPham, p.TenSanPham, p.SoLuongCan, p.SoLuongTon })
            }) });
    }

    // Không lập đơn giữ kho khi chưa có contract thu, hủy sau 10 phút và xử lý thu trễ.
    [HttpPost("mon-rieng")]
    [HttpPost("mon-rieng/{maDonHang:int}/thanh-toan")]
    [HttpPost("mon-rieng/{maDonHang:int}/huy")]
    public IActionResult ChuaMo() => StatusCode(503, new { maKetQua = "CONTRACT_CHUA_SAN_SANG",
        message = "Tạm thời chưa thể đặt bắp nước riêng trên web." });
}
