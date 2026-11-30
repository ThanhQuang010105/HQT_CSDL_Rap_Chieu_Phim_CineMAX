// =============================================================
// FILE: Core/Database/DbHelper.cs
// Phụ trách: TV4
// Mô tả: Lớp trung tâm gọi Stored Procedure – KHÔNG có SQL inline.
//        Hỗ trợ: NonQuery | DataTable | Scalar | Reader | Transaction
// =============================================================
using System.Data;
using Microsoft.Data.SqlClient;

namespace CineMax.Api.Core.Database
{
    public static class DbHelper
    {
        private static string _connectionString = string.Empty;

        public static void Initialize(string connectionString)
            => _connectionString = connectionString;

        // ── Tạo kết nối mới ──────────────────────────────────
        public static SqlConnection CreateConnection()
            => new SqlConnection(_connectionString);

        // ── Gọi SP – không trả về dữ liệu ───────────────────
        public static void ExecuteNonQuery(
            string spName,
            SqlParameter[]? parameters = null,
            SqlTransaction? transaction = null)
        {
            using var conn = transaction?.Connection ?? CreateConnection();
            using var cmd  = BuildCommand(spName, conn, parameters, transaction);
            if (conn.State == ConnectionState.Closed) conn.Open();
            cmd.ExecuteNonQuery();
        }

        // ── Gọi SP – trả về DataTable ────────────────────────
        public static DataTable ExecuteDataTable(
            string spName,
            SqlParameter[]? parameters = null,
            SqlTransaction? transaction = null)
        {
            using var conn = transaction?.Connection ?? CreateConnection();
            using var cmd  = BuildCommand(spName, conn, parameters, transaction);
            if (conn.State == ConnectionState.Closed) conn.Open();

            var dt = new DataTable();
            using var da = new SqlDataAdapter(cmd);
            da.Fill(dt);
            return dt;
        }

        // ── Gọi SP – trả về scalar ───────────────────────────
        public static object? ExecuteScalar(
            string spName,
            SqlParameter[]? parameters = null,
            SqlTransaction? transaction = null)
        {
            using var conn = transaction?.Connection ?? CreateConnection();
            using var cmd  = BuildCommand(spName, conn, parameters, transaction);
            if (conn.State == ConnectionState.Closed) conn.Open();
            return cmd.ExecuteScalar();
        }

        // ── Gọi SP – trả về Reader (caller tự đóng conn) ────
        public static SqlDataReader ExecuteReader(
            SqlConnection conn,
            string spName,
            SqlParameter[]? parameters = null,
            SqlTransaction? transaction = null)
        {
            var cmd = BuildCommand(spName, conn, parameters, transaction);
            if (conn.State == ConnectionState.Closed) conn.Open();
            return cmd.ExecuteReader(CommandBehavior.CloseConnection);
        }

        // ── Helper: build SqlCommand chuẩn ───────────────────
        private static SqlCommand BuildCommand(
            string spName,
            SqlConnection conn,
            SqlParameter[]? parameters,
            SqlTransaction? transaction)
        {
            var cmd = new SqlCommand(spName, conn)
            {
                CommandType    = CommandType.StoredProcedure,
                CommandTimeout = 30
            };
            if (parameters   != null) cmd.Parameters.AddRange(parameters);
            if (transaction  != null) cmd.Transaction = transaction;
            return cmd;
        }
    }
}

