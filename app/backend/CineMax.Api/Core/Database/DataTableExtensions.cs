// =============================================================
// Phụ trách: TV4
// Mô tả: Extension helper để map DataTable → DTO an toàn.
//        Dùng trong tất cả Repository để tránh viết lặp null-check.
// =============================================================
using System.Data;
using System.Globalization;

namespace CineMax.Api.Core.Database
{
    public static class DataTableExtensions
    {
        public static string  Str(this DataRow r, string col) => r[col]?.ToString() ?? string.Empty;
        public static int     GetInt32(this DataRow r, string col) => r[col] == DBNull.Value ? 0 : Convert.ToInt32(r[col], CultureInfo.InvariantCulture);
        public static decimal Dec(this DataRow r, string col) => r[col] == DBNull.Value ? 0m : Convert.ToDecimal(r[col], CultureInfo.InvariantCulture);
        public static bool    Bool(this DataRow r, string col) => r[col] != DBNull.Value && Convert.ToBoolean(r[col], CultureInfo.InvariantCulture);
        public static DateTime? NullableDate(this DataRow r, string col)
            => r[col] == DBNull.Value ? null : Convert.ToDateTime(r[col], CultureInfo.InvariantCulture);
        public static int? NullableInt(this DataRow r, string col)
            => r[col] == DBNull.Value ? null : Convert.ToInt32(r[col], CultureInfo.InvariantCulture);

        // Map toàn bộ DataTable → List<T> bằng selector function
        public static List<T> ToList<T>(this DataTable dt, Func<DataRow, T> selector)
            => dt.AsEnumerable().Select(selector).ToList();
    }
}

