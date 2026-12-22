// =============================================================
// Phụ trách: TV1 - Lịch chiếu: lập lịch (QL11, QL12), sự cố (QL13, QL14)
// =============================================================
using System.Security.Claims;
using CineMax.Api.Modules.Rap.DTOs;
using CineMax.Api.Modules.Rap.Services;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Rap.Controllers;

[ApiController]
[Route("api/rap/lich-chieu")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
[ProducesResponseType(StatusCodes.Status401Unauthorized)]
[ProducesResponseType(StatusCodes.Status403Forbidden)]
public sealed class LichChieuController(RapService service) : ControllerBase
{
    [HttpGet("du-lieu")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocDuLieu(CancellationToken cancellationToken, [FromQuery] DateOnly? ngay = null)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.DocDuLieuLapLichAsync(maNhanVien, maCumRap, cancellationToken, ngay);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.DuLieu),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được dữ liệu lập lịch.")
        };
    }

    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocLichNgay([FromQuery] DateOnly ngay, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.DocLichChieuNgayAsync(maNhanVien, maCumRap, ngay, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.CacSuat),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được lịch chiếu.")
        };
    }

    [HttpPost]
    [ProducesResponseType(typeof(KetQuaTaoSuatChieu), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> TaoSuatChieu(TaoSuatChieuRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.TaoSuatChieuAsync(maNhanVien, maCumRap, request, cancellationToken);
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "PHIM_KHONG_KHAI_THAC" => Conflict(new { maKetQua, message = "Phim chưa được phép khai thác tại cụm rạp vào ngày chiếu đã chọn." }),
            "CHUA_TOI_NGAY_KHOI_CHIEU" => Conflict(new { maKetQua, message = "Phim chưa tới ngày khởi chiếu, chưa thể tạo suất chiếu." }),
            "TRUOC_NGAY_KHOI_CHIEU" => BadRequest(new { maKetQua, message = "Ngày chiếu không được trước ngày khởi chiếu của phim." }),
            "TRUNG_LICH" => Conflict(new { maKetQua, message = $"Phòng đã có suất từ {ketQua.TrungBatDau:HH:mm} đến {ketQua.TrungKetThuc:HH:mm}." }),
            "TRUNG_SUAT_DA_HUY" => Conflict(new { maKetQua, message = "Phòng có một suất đã hủy đúng giờ này. Hãy chọn giờ bắt đầu khác." }),
            "PHONG_BAO_TRI" => Conflict(new { maKetQua, message = "Phòng chiếu đang bảo trì." }),
            "PHONG_CHUA_CO_GHE" => Conflict(new { maKetQua, message = "Phòng chiếu chưa được khai báo ghế." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Lịch đang được cập nhật. Vui lòng thử lại." }),
            "THOI_GIAN_DA_QUA" => BadRequest(new { maKetQua, message = "Giờ bắt đầu đã qua." }),
            "NGOAI_GIO_MO_CUA" => BadRequest(new { maKetQua, message = "Giờ bắt đầu nằm ngoài giờ mở cửa của rạp." }),
            "GIA_KHONG_PHU_HOP" => BadRequest(new { maKetQua, message = "Khung giá không khớp loại phòng, giờ chiếu hoặc ngày chiếu." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Chọn đủ phim, phòng, khung giá, ngày và giờ bắt đầu." }),
            _ => Problem("Không tạo được suất chiếu.")
        };
    }

    [HttpGet("su-co")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> DocDuLieuSuCo(CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        var ketQua = await service.DocDuLieuSuCoAsync(maNhanVien, maCumRap, cancellationToken);
        return ketQua.MaKetQua switch
        {
            "OK" => Ok(ketQua.DuLieu),
            "KHONG_CO_QUYEN" => Forbid(),
            _ => Problem("Không tải được danh sách suất chiếu.")
        };
    }

    [HttpPost("{maSuatChieu:int}/huy")]
    [ProducesResponseType(typeof(KetQuaXuLySuCo), StatusCodes.Status200OK)]
    public async Task<IActionResult> HuySuat(
        int maSuatChieu, HuySuatRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        return TraKetQuaSuCo(await service.HuySuatAsync(
            maNhanVien, maCumRap, maSuatChieu, request, cancellationToken));
    }

    [HttpPost("{maSuatChieu:int}/chuyen-phong")]
    [ProducesResponseType(typeof(KetQuaXuLySuCo), StatusCodes.Status200OK)]
    public async Task<IActionResult> ChuyenPhong(
        int maSuatChieu, ChuyenPhongRequest request, CancellationToken cancellationToken)
    {
        if (!LayPhien(out var maNhanVien, out var maCumRap)) return Forbid();

        return TraKetQuaSuCo(await service.ChuyenPhongAsync(
            maNhanVien, maCumRap, maSuatChieu, request, cancellationToken));
    }

    private IActionResult TraKetQuaSuCo(KetQuaXuLySuCo ketQua)
    {
        var maKetQua = ketQua.MaKetQua;
        return maKetQua switch
        {
            "OK" => Ok(ketQua),
            "KHONG_CO_QUYEN" => Forbid(),
            "KHONG_TIM_THAY_SUAT" => NotFound(new { maKetQua, message = "Không tìm thấy suất chiếu tại cụm rạp." }),
            "SUAT_DA_HUY" => Conflict(new { maKetQua, message = "Suất chiếu đã được hủy trước đó." }),
            "SUAT_DA_KET_THUC" => Conflict(new { maKetQua, message = "Suất chiếu đã kết thúc." }),
            "KHAC_LOAI_PHONG" => Conflict(new { maKetQua, message = "Phòng mới phải cùng loại với phòng hiện tại." }),
            "PHONG_BAO_TRI" => Conflict(new { maKetQua, message = "Phòng mới đang bảo trì." }),
            "PHONG_CHUA_CO_GHE" => Conflict(new { maKetQua, message = "Phòng mới chưa được khai báo ghế." }),
            "TRUNG_LICH" => Conflict(new { maKetQua, message = "Phòng mới đã có suất trong khung giờ này." }),
            "TRUNG_SUAT_DA_HUY" => Conflict(new { maKetQua, message = "Phòng mới có một suất đã hủy đúng giờ này." }),
            "THU_LAI" => Conflict(new { maKetQua, message = "Suất đang được cập nhật. Vui lòng thử lại." }),
            "PHONG_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Chọn một phòng khác tại cụm rạp." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { maKetQua, message = "Nhập lý do xử lý (tối đa 300 ký tự)." }),
            _ => Problem("Không xử lý được suất chiếu.")
        };
    }

    private bool LayPhien(out int maNhanVien, out int maCumRap)
    {
        maCumRap = 0;
        return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out maNhanVien) && maNhanVien > 0
            && int.TryParse(User.FindFirstValue(AuthController.ClaimMaCumRap), out maCumRap) && maCumRap > 0;
    }
}
