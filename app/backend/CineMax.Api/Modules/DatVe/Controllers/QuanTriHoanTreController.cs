using System.ComponentModel.DataAnnotations;
using System.Globalization;
using System.Security.Claims;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers;

public sealed record DuyetHoanTreRequest([Required, StringLength(50), RegularExpression("^[A-Za-z0-9._-]+$")] string MaGiaoDich);

[ApiController]
[Route("api/quan-tri/hoan-thu-tre")]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class QuanTriHoanTreController : ControllerBase
{
    [HttpGet]
    public Task<IActionResult> Doc(CancellationToken ct) => XuLy(null, ct);

    [HttpPost("duyet")]
    public Task<IActionResult> Duyet(DuyetHoanTreRequest data, CancellationToken ct)
    {
        if (Request.Headers["Sec-Fetch-Site"].ToString() is "cross-site" or "same-site") return Task.FromResult<IActionResult>(Forbid());
        return XuLy(data.MaGiaoDich, ct);
    }

    private async Task<IActionResult> XuLy(string? giaoDich, CancellationToken ct)
    {
        try
        {
            var actor = int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!, CultureInfo.InvariantCulture);
            var (ma, rows) = await HoanTreService.QuanTriAsync(actor, giaoDich, ct);
            return ma switch
            {
                "OK" => Ok(rows),
                "KHONG_CO_QUYEN" => Forbid(),
                "KHONG_TIM_THAY" => NotFound(new { message = "Không tìm thấy khoản thu trễ." }),
                _ => Problem("Không thể xử lý khoản hoàn.")
            };
        }
        catch (Exception ex) when (HoanTreService.LaLoiThuLai(ex))
        { return Conflict(new { message = "Chưa xác nhận được kết quả. Hãy tải lại danh sách trước khi thử lại." }); }
    }
}
