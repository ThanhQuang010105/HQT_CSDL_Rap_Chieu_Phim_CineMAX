// =============================================================
// Phụ trách: TV4
// Mô tả: Kết quả chuẩn khi gọi Stored Procedure
// =============================================================
namespace CineMax.Api.Core.Database
{
    public class KetQuaDto
    {
        public string Code { get; set; } = "OK";
        public string ThongBao { get; set; } = string.Empty;
        public object? DuLieu { get; set; }
        public bool ThanhCong => Code == "OK";
    }
}
