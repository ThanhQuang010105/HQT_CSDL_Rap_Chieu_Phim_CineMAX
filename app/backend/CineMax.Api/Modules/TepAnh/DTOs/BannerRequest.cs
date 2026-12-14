using System.ComponentModel.DataAnnotations;
using System.Data;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Modules.TepAnh.DTOs;

public sealed class BannerRequest : IValidatableObject
{
    [Required, StringLength(200)] public string TieuDe { get; set; } = "";
    [StringLength(4000)] public string? MoTa { get; set; }
    [StringLength(2048)] public string? LinkLienKet { get; set; }
    [Required] public DateTime? ThoiGianBatDau { get; set; }
    public DateTime? ThoiGianKetThuc { get; set; }
    [Required, RegularExpression("Ẩn|Hiển thị")] public string TrangThai { get; set; } = "Ẩn";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        // Lưu giờ Việt Nam theo lịch quản lý, với cùng độ chính xác đến giây như SQL.
        if (ThoiGianBatDau is { } start && (start.Kind != DateTimeKind.Unspecified || start.Ticks % TimeSpan.TicksPerSecond != 0) ||
            ThoiGianKetThuc is { } end && (end.Kind != DateTimeKind.Unspecified || end.Ticks % TimeSpan.TicksPerSecond != 0))
            yield return new("Nhập giờ Việt Nam với độ chính xác đến giây, không kèm múi giờ.");
        if (ThoiGianKetThuc <= ThoiGianBatDau)
            yield return new("Thời gian kết thúc phải sau thời gian bắt đầu.");
        var link = LinkLienKet?.Trim();
        if (!string.IsNullOrEmpty(link) && (link.Any(char.IsControl) || link.Contains('\\') ||
            !(link.StartsWith('/') && !link.StartsWith("//", StringComparison.Ordinal)) &&
            !(Uri.TryCreate(link, UriKind.Absolute, out var uri) && uri.Scheme is "https" or "http" && uri.Host.Length > 0)))
            yield return new("Link phải là đường dẫn nội bộ bắt đầu bằng / hoặc địa chỉ HTTP/HTTPS.");
    }

    internal void AddParameters(SqlCommand command)
    {
        command.Parameters.Add("@TieuDe", SqlDbType.NVarChar, 200).Value = TieuDe.Trim();
        command.Parameters.Add("@MoTa", SqlDbType.NVarChar, -1).Value = TextOrNull(MoTa);
        command.Parameters.Add("@LinkLienKet", SqlDbType.NVarChar, 2048).Value = TextOrNull(LinkLienKet);
        command.Parameters.Add("@ThoiGianBatDau", SqlDbType.DateTime2).Value = ThoiGianBatDau!.Value;
        command.Parameters.Add("@ThoiGianKetThuc", SqlDbType.DateTime2).Value = (object?)ThoiGianKetThuc ?? DBNull.Value;
        command.Parameters.Add("@TrangThai", SqlDbType.NVarChar, 20).Value = TrangThai;
    }

    private static object TextOrNull(string? value) => string.IsNullOrWhiteSpace(value) ? DBNull.Value : value.Trim();
}
