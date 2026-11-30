// =============================================================
// FILE: Models/Common/KetQuaDto.cs
// Phụ trách: TV4
// Mô tả: Kết quả chuẩn khi gọi Stored Procedure
// =============================================================
namespace CineMax.Api.Models.Common
{
    public class KetQuaDto
    {
        public string Code { get; set; } = "OK";
        public string ThongBao { get; set; } = string.Empty;
        public object? DuLieu { get; set; }
        public bool ThanhCong => Code == "OK";
    }
}
