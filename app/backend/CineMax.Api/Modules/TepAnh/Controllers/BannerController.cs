using System.Data;
using CineMax.Api.Core.Database;
using CineMax.Api.Modules.TaiKhoan;
using CineMax.Api.Modules.TepAnh.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TepAnh.Controllers;

[ApiController]
[Authorize(Roles = nameof(VaiTro.QuanTri))]
[Route("api/quan-tri/banner")]
public sealed class BannerController : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> DanhSach(CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo.sp_DocBanner", connection) { CommandType = CommandType.StoredProcedure };
        await connection.OpenAsync(cancellationToken);
        await using var reader = await command.ExecuteReaderAsync(cancellationToken);
        var banners = new List<object>();
        while (await reader.ReadAsync(cancellationToken))
        {
            banners.Add(new {
                MaBanner = reader.GetInt32(0),
                ObjectKey = reader.GetString(1),
                TieuDe = reader.GetString(2),
                MoTa = reader.IsDBNull(3) ? null : reader.GetString(3),
                LinkLienKet = reader.IsDBNull(4) ? null : reader.GetString(4),
                ThoiGianBatDau = reader.GetDateTime(5),
                ThoiGianKetThuc = reader.IsDBNull(6) ? (DateTime?)null : reader.GetDateTime(6),
                TrangThai = reader.GetString(7)
            });
        }
        return Ok(banners);
    }

    [HttpPut("{ma:int:min(1)}")]
    public async Task<IActionResult> CapNhat(int ma, BannerRequest banner, CancellationToken cancellationToken)
    {
        await using var connection = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo.sp_CapNhatBanner", connection) { CommandType = CommandType.StoredProcedure };
        command.Parameters.Add("@MaBanner", SqlDbType.Int).Value = ma;
        banner.AddParameters(command);
        await connection.OpenAsync(cancellationToken);
        return await command.ExecuteScalarAsync(cancellationToken) is 1
            ? Ok(new { maBanner = ma })
            : NotFound(new { message = "Banner không còn tồn tại." });
    }
}
