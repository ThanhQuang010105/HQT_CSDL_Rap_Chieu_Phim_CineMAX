using System.Data;
using CineMax.Api.Core.Database;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TepAnh.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/banner")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class BannerCongKhaiController : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> DanhSach(CancellationToken ct)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo.sp_DocBannerCongKhai", connection)
            { CommandType = CommandType.StoredProcedure };
        await connection.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var banners = new List<BannerTrangChu>();
        while (await reader.ReadAsync(ct))
            banners.Add(new(reader.GetInt32(0), reader.GetString(1), reader.GetString(2),
                reader.IsDBNull(3) ? null : reader.GetString(3),
                reader.IsDBNull(4) ? null : reader.GetString(4)));
        return Ok(banners);
    }
}

public sealed record BannerTrangChu(int MaBanner, string ObjectKey, string TieuDe, string? MoTa, string? LinkLienKet);
