// =============================================================
// FILE: Core/Extensions/DataTableExtensions.cs
// Phụ trách: TV4
// Mô tả: Extension helper để map DataTable → DTO an toàn.
//        Dùng trong tất cả Repository để tránh viết lặp null-check.
// =============================================================
using System.Data;

namespace CineMax.Api.Core.Extensions
{
    public static class DataTableExtensions
    {
        public static string  Str(this DataRow r, string col) => r[col]?.ToString() ?? string.Empty;
        public static int     Int(this DataRow r, string col) => r[col] == DBNull.Value ? 0 : Convert.ToInt32(r[col]);
        public static decimal Dec(this DataRow r, string col) => r[col] == DBNull.Value ? 0m : Convert.ToDecimal(r[col]);
        public static bool    Bool(this DataRow r, string col) => r[col] != DBNull.Value && Convert.ToBoolean(r[col]);
        public static DateTime? NullableDate(this DataRow r, string col)
            => r[col] == DBNull.Value ? null : Convert.ToDateTime(r[col]);
        public static int? NullableInt(this DataRow r, string col)
            => r[col] == DBNull.Value ? null : Convert.ToInt32(r[col]);

        // Map toàn bộ DataTable → List<T> bằng selector function
        public static List<T> ToList<T>(this DataTable dt, Func<DataRow, T> selector)
            => dt.AsEnumerable().Select(selector).ToList();
    }
}

