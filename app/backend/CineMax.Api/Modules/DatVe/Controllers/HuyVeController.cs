using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Services;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve/phieu/{maDatVe:int}/huy-ve")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class HuyVeController(IHuyVeService service) : ControllerBase
{
    [HttpPost("xem-truoc")]
    public Task<IActionResult> XemTruoc(int maDatVe, [FromBody] HuyVeRequest request, CancellationToken ct)
        => XuLyAsync(maDatVe, request, false, ct);

    [HttpPost]
    public Task<IActionResult> XacNhan(int maDatVe, [FromBody] HuyVeRequest request, CancellationToken ct)
        => XuLyAsync(maDatVe, request, true, ct);

    private async Task<IActionResult> XuLyAsync(int id, HuyVeRequest request, bool xacNhan, CancellationToken ct)
    {
        var (khach, token, coPhien) = await GuestBookingTokenHelper.DocPhienHienTaiAsync(HttpContext, id);
        if (!coPhien || (request.YeuCauDangNhap && khach == null))
            return Unauthorized(new { maKetQua = "CHUA_DANG_NHAP", message = "Phiên đã hết hạn. Hãy đăng nhập lại hoặc mang vé đến quầy." });
        var kq = await service.XuLyAsync(id, khach, token, request, xacNhan, ct);
        return kq.MaKetQua switch
        {
            "OK" or "DA_HUY" => Ok(kq),
            "KHONG_CO_QUYEN" or "VE_KHONG_HOP_LE" => StatusCode(403, new { kq.MaKetQua, message = "Bạn không có quyền hủy vé này." }),
            "DU_LIEU_KHONG_HOP_LE" => BadRequest(new { kq.MaKetQua, message = "Vui lòng kiểm tra lại danh sách vé và phí hủy." }),
            "THU_LAI" => StatusCode(503, new { kq.MaKetQua, message = "Hãy kiểm tra lại lịch sử vé trước khi thử lại." }),
            _ => Conflict(new { kq.MaKetQua, message = kq.MaKetQua switch
            {
                "BAO_GIA_DA_THAY_DOI" => "Phí hủy đã thay đổi. Hãy xem lại trước khi xác nhận.",
                "SUAT_DA_BAT_DAU" => "Suất chiếu đã bắt đầu. Bạn không thể hủy vé.",
                "PHIEU_CHUA_THANH_TOAN" => "Phiếu chưa được thanh toán.",
                "GIAO_DICH_KHONG_KHOP" => "Không đối chiếu được giao dịch gốc. Vui lòng liên hệ quầy bán vé.",
                "TRA_GHE_THAT_BAI" => "Chưa trả được đủ ghế. Vé vẫn còn hiệu lực.",
                _ => "Trạng thái vé đã thay đổi. Hãy tra cứu lại vé."
            } })
        };
    }
}
