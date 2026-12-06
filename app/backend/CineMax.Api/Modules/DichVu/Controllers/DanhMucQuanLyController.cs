using System.ComponentModel.DataAnnotations;
using CineMax.Api.Modules.DichVu.DTOs;
using CineMax.Api.Modules.DichVu.Repositories;
using CineMax.Api.Modules.TaiKhoan;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.DichVu.Controllers;

[ApiController]
[Route("api/dichvu/quan-ly/danh-muc")]
[Authorize(Roles = nameof(VaiTro.QuanLy))]
public sealed class DanhMucQuanLyController(DanhMucRepository repository) : ControllerBase
{
    [HttpGet("san-pham")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<ActionResult<IReadOnlyList<SanPhamDanhMucDto>>> LayDanhSachSanPham(
        [FromQuery, StringLength(100)] string? tuKhoa,
        [FromQuery, StringLength(20)] string? loaiSanPham,
        [FromQuery, StringLength(20)] string? trangThai,
        CancellationToken cancellationToken)
    {
        try
        {
            return Ok(await repository.LayDanhSachSanPhamAsync(
                tuKhoa, loaiSanPham, trangThai, cancellationToken));
        }
        catch (SqlException ex) when (ex.Number is 51001 or 51002)
        {
            var message = ex.Number == 51001
                ? "Loại sản phẩm không hợp lệ."
                : "Trạng thái sản phẩm không hợp lệ.";
            return BadRequest(new { message });
        }
    }

    [HttpPost("san-pham")]
    [ProducesResponseType<KetQuaLuuSanPham>(StatusCodes.Status201Created)]
    public Task<IActionResult> ThemSanPham(LuuSanPhamRequest request, CancellationToken cancellationToken) =>
        LuuSanPham(null, request, cancellationToken);

    [HttpPut("san-pham/{maSanPham:int:min(1)}")]
    [ProducesResponseType<KetQuaLuuSanPham>(StatusCodes.Status200OK)]
    public Task<IActionResult> SuaSanPham(
        int maSanPham, LuuSanPhamRequest request, CancellationToken cancellationToken) =>
        LuuSanPham(maSanPham, request, cancellationToken);

    [HttpPatch("san-pham/{maSanPham:int:min(1)}/trang-thai")]
    [ProducesResponseType<KetQuaLuuSanPham>(StatusCodes.Status200OK)]
    public async Task<IActionResult> DoiTrangThai(
        int maSanPham, DoiTrangThaiSanPhamRequest request, CancellationToken cancellationToken)
    {
        try
        {
            var ma = await repository.DoiTrangThaiSanPhamAsync(maSanPham, request.TrangThai, cancellationToken);
            return ma is int id ? Ok(new KetQuaLuuSanPham(id)) : KhongTimThaySanPham();
        }
        catch (SqlException ex) when (ex.Number == 51002)
        {
            return BadRequest(new { message = "Trạng thái sản phẩm không hợp lệ." });
        }
    }

    private async Task<IActionResult> LuuSanPham(
        int? maSanPham, LuuSanPhamRequest request, CancellationToken cancellationToken)
    {
        if (request.DonGia is <= 0 or > 9999999999999999.99m || decimal.Round(request.DonGia, 2) != request.DonGia)
            return BadRequest(new { message = "Đơn giá phải lớn hơn 0, tối đa 16 chữ số phần nguyên và 2 chữ số thập phân." });

        try
        {
            var ma = await repository.LuuSanPhamAsync(maSanPham, request, cancellationToken);
            if (ma is not int id) return KhongTimThaySanPham();

            var ketQua = new KetQuaLuuSanPham(id);
            return maSanPham is null ? StatusCode(StatusCodes.Status201Created, ketQua) : Ok(ketQua);
        }
        catch (SqlException ex) when (ex.Number == 51001)
        {
            return BadRequest(new { message = "Loại sản phẩm không hợp lệ." });
        }
    }

    private NotFoundObjectResult KhongTimThaySanPham() =>
        NotFound(new { message = "Không tìm thấy sản phẩm." });
}
