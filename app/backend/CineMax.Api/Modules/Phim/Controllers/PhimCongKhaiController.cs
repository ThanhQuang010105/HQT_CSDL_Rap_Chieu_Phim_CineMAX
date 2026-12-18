using System.Data;
using System.Text;
using CineMax.Api.Core.Database;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.Phim.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/phim/sap-chieu")]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public sealed class PhimCongKhaiController : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> DanhSach(CancellationToken ct)
    {
        await using var db = DbHelper.CreateConnection();
        await using var command = new SqlCommand("dbo.sp_DocPhimSapChieuCongKhai", db)
            { CommandType = CommandType.StoredProcedure };
        await db.OpenAsync(ct);
        await using var reader = await command.ExecuteReaderAsync(ct);
        var json = new StringBuilder();
        while (await reader.ReadAsync(ct))
            if (!reader.IsDBNull(0)) json.Append(reader.GetString(0));
        return Content(json.Length > 0 ? json.ToString() : "[]", "application/json");
    }
}
