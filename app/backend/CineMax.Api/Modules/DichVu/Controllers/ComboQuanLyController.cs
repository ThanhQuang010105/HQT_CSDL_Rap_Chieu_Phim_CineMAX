using System.ComponentModel.DataAnnotations;
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Controllers;

[ApiController]
[Route("api/dichvu/quan-ly/danh-muc/combo")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
public sealed class ComboQuanLyController(DanhMucRepository repository) : ControllerBase
{
    [HttpGet]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<IReadOnlyList<ComboDanhMucDto>>> LayDanhSachCombo(
        [FromQuery, StringLength(100)] string? tuKhoa,
        [FromQuery, StringLength(20)] string? trangThai,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await repository.LayDanhSachComboAsync(tuKhoa, trangThai, null, cancellationToken));
        }
        catch (SqlException ex) when (ex.Number == 51003)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpGet("{maCombo:int:min(1)}")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<ActionResult<ComboDanhMucDto>> LayCombo(int maCombo, CancellationToken cancellationToken)
    {
        var danhSach = await repository.LayDanhSachComboAsync(null, null, maCombo, cancellationToken);
        return danhSach.Count == 0 ? KhongTimThayCombo() : Ok(danhSach[0]);
    }

    [HttpPost]
    [ProducesResponseType<KetQuaLuuCombo>(StatusCodes.Status201Created)]
    public Task<IActionResult> ThemCombo(LuuComboRequest request, CancellationToken cancellationToken) =>
        LuuCombo(null, request, cancellationToken);

    [HttpPut("{maCombo:int:min(1)}")]
    [ProducesResponseType<KetQuaLuuCombo>(StatusCodes.Status200OK)]
    public Task<IActionResult> SuaCombo(int maCombo, LuuComboRequest request, CancellationToken cancellationToken) =>
        LuuCombo(maCombo, request, cancellationToken);

    [HttpPatch("{maCombo:int:min(1)}/trang-thai")]
    [ProducesResponseType<KetQuaLuuCombo>(StatusCodes.Status200OK)]
    public async Task<IActionResult> DoiTrangThaiCombo(
        int maCombo, DoiTrangThaiComboRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var ma = await repository.DoiTrangThaiComboAsync(maCombo, request.TrangThai, cancellationToken);
            return ma is int id ? Ok(new KetQuaLuuCombo(id)) : KhongTimThayCombo();
        }
        catch (SqlException ex) when (ex.Number is 51003 or 51005)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private async Task<IActionResult> LuuCombo(
        int? maCombo, LuuComboRequest request, CancellationToken cancellationToken)
    {
        if (request.GiaCombo is <= 0 or > 9999999999999999.99m || decimal.Round(request.GiaCombo, 2) != request.GiaCombo)
            return BadRequest(new { message = "Giá combo phải lớn hơn 0, tối đa 16 chữ số phần nguyên và 2 chữ số thập phân." });

        if (request.ThanhPhan.Any(dong => dong is null))
            return BadRequest(new { message = "Thành phần combo không được để trống." });

        try
        {
            var ma = await repository.LuuComboAsync(maCombo, request, cancellationToken);
            if (ma is not int id) return KhongTimThayCombo();

            var ketQua = new KetQuaLuuCombo(id);
            return maCombo is null ? CreatedAtAction(nameof(LayCombo), new { maCombo = id }, ketQua) : Ok(ketQua);
        }
        catch (SqlException ex) when (ex.Number is 51004 or 51005 or 51006)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    private NotFoundObjectResult KhongTimThayCombo() => NotFound(new { message = "Không tìm thấy combo." });
}
