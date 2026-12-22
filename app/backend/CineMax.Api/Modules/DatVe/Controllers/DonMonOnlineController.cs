using CineMax.Api.Modules.DatVe.DTOs;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DatVe.Controllers;

[ApiController]
[Route("api/datve/mon-rieng")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class DonMonOnlineController(DonMonOnlineService service, DonMonOnlineRepository repository) : ControllerBase
{
    private const string GuestCookie = "cinemax.kh.mon";
    private async Task<(int? Customer, byte[]? Token)> OwnerAsync()
    {
        var auth = await HttpContext.AuthenticateAsync(AuthController.CustomerScheme);
        if (auth.Succeeded && GuestBookingTokenHelper.LayMaKhachHangTuUser(auth.Principal, out var customer)) return (customer, null);
        return (null, GuestBookingTokenHelper.DocVaBamCookie(Request.Cookies[GuestCookie], 1));
    }

    // Cấp phiên trước khi lập đơn để thử lại yêu cầu mất phản hồi vẫn dùng cùng chủ đơn.
    [HttpPost("phien")]
    public async Task<IActionResult> Phien()
    {
        var owner = await OwnerAsync();
        if (owner.Customer is null && owner.Token is null)
        {
            var (token, _) = GuestBookingTokenHelper.TaoTokenMoi();
            Response.Cookies.Append(GuestCookie, GuestBookingTokenHelper.DongGoiCookie(1, token),
                new CookieOptions { HttpOnly = true, Secure = Request.IsHttps, SameSite = SameSiteMode.Lax, Path = "/api/datve/mon-rieng", MaxAge = TimeSpan.FromDays(30) });
        }
        return NoContent();
    }

    [HttpGet]
    public async Task<IActionResult> DanhSach(CancellationToken ct)
    {
        var owner = await OwnerAsync();
        return Ok(await repository.DocAsync(owner.Customer, null, ct, owner.Token));
    }

    [HttpGet("{id:int:min(1)}")]
    public async Task<IActionResult> ChiTiet(int id, CancellationToken ct)
    {
        var owner = await OwnerAsync();
        return Result(await repository.ChiTietAsync(owner.Customer, id, ct, owner.Token));
    }

    [HttpPost]
    public async Task<IActionResult> Tao([FromBody] TaoDonMonOnlineRequest? request, CancellationToken ct)
    {
        var owner = await OwnerAsync();
        if ((request?.YeuCauDangNhap == true && owner.Customer is null) || (owner.Customer is null && owner.Token is null))
            return Unauthorized(new { maKetQua = "PHIEN_CHUA_SAN_SANG", message = "Vui lòng tải lại trang để khởi tạo phiên đặt món." });
        try { return Result(await service.TaoAsync(owner.Customer, request, ct, owner.Token)); }
        catch (SqlException ex) when (ex.Number is 1205 or 1222 or 51222 or 51205)
        { return Result(new("THU_LAI")); }
    }

    [HttpPost("{id:int:min(1)}/huy")]
    public async Task<IActionResult> Huy(int id, CancellationToken ct)
    {
        var owner = await OwnerAsync();
        return Result(await repository.HuyAsync(owner.Customer, id, ct, owner.Token));
    }

    [HttpPut("{id:int:min(1)}/khach-vang-lai")]
    public async Task<IActionResult> LuuKhach(int id, [FromBody] CapNhatKhachVangLaiRequest? request, CancellationToken ct)
    {
        var owner = await OwnerAsync();
        if (owner.Customer is not null) return StatusCode(403);
        return Result(await service.LuuKhachAsync(id, owner.Token, request, ct));
    }

    [HttpPost("{id:int:min(1)}/thanh-toan")]
    public async Task<IActionResult> ThanhToan(int id, [FromBody] ThanhToanOnlineRequest? request, CancellationToken ct)
    {
        var owner = await OwnerAsync();
        var result = await service.ThanhToanAsync(owner.Customer, id, request, ct, owner.Token);
        if (result.MaKetQua is "OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN")
        {
            var fresh = await repository.ChiTietAsync(owner.Customer, id, ct, owner.Token);
            result = result with { DonHang = fresh.DonHang };
        }
        return Result(result);
    }

    private IActionResult Result(KetQuaDonMonOnline result)
    {
        if (result.MaKetQua is "OK" or "DA_GHI_NHAN" or "DA_CHUYEN_HOAN") return Ok(result);
        var message = result.MaKetQua switch
        {
            "KHONG_DU_TON" => "Một số món vừa hết hoặc không đủ số lượng. Vui lòng tải lại danh mục.",
            "CHUA_LUU_THONG_TIN_KHACH" => "Vui lòng lưu thông tin nhận món trước khi thanh toán.",
            "THONG_TIN_KHACH_KHONG_HOP_LE" => "Vui lòng nhập họ tên, số điện thoại 10 chữ số bắt đầu bằng 0 và email hợp lệ nếu có.",
            "EMAIL_DA_CO_TAI_KHOAN" or "EMAIL_DA_DUOC_SU_DUNG" => "Email đã được dùng cho hồ sơ khác. Vui lòng đăng nhập hoặc dùng email khác.",
            "DU_LIEU_KHONG_HOP_LE" => "Rạp hoặc danh sách món không hợp lệ. Vui lòng kiểm tra lại.",
            "KHONG_TIM_THAY_DON" => "Không tìm thấy đơn bắp nước của bạn.",
            "DON_HET_HAN" => "Đơn đã hết hạn thanh toán. Hàng đã được trả về kho.",
            "DON_DA_THANH_TOAN" => "Đơn đã thanh toán, không thể hủy đơn giữ hàng.",
            "DON_KHONG_CHO_THANH_TOAN" => "Đơn đã hủy hoặc đã thanh toán. Vui lòng kiểm tra lại trạng thái.",
            "QUA_NHIEU_DON_DANG_GIU" => "Bạn có 5 đơn đang giữ hàng. Hãy thanh toán hoặc hủy đơn cũ trước.",
            "YEU_CAU_KHONG_KHOP" or "GIAO_DICH_KHONG_KHOP" => "Yêu cầu đã được dùng cho giao dịch khác. Hãy kiểm tra lại đơn; không thanh toán thêm.",
            _ when result.ChoDoiSoat => "Đang đối soát giao dịch. Vui lòng kiểm tra lại đơn, không thanh toán thêm.",
            _ => "Chưa thể xử lý đơn. Vui lòng thử lại bằng cùng yêu cầu."
        };
        var body = new { result.MaKetQua, result.ChoDoiSoat, message };
        return result.MaKetQua switch
        {
            "KHONG_TIM_THAY_DON" => NotFound(body),
            "DU_LIEU_KHONG_HOP_LE" or "THONG_TIN_KHACH_KHONG_HOP_LE" => BadRequest(body),
            _ => Conflict(body)
        };
    }
}
