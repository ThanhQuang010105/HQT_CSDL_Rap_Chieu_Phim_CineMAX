// =============================================================
// FILE: Core/Helpers/DemoHelper.cs
// Phụ trách: TV4
// Mô tả: Chạy kịch bản tranh chấp T1/T2 trên luồng nền async.
//        Nhận log realtime từ RAISERROR WITH NOWAIT trong SP.
// =============================================================
using System.Data;
using Microsoft.Data.SqlClient;
using CineMax.Api.Core.Database;

namespace CineMax.Api.Core.Helpers
{
    public class DemoHelper
    {
        private readonly string _connectionString;

        public DemoHelper(string connectionString)
            => _connectionString = connectionString;

        // ── Chạy một giao tác (T1 hoặc T2) trên luồng nền ───
        public Task RunTransactionAsync(
            string           spName,
            SqlParameter[]?  parameters,
            Action<string>   onLog,       // Nhận từng dòng log từ RAISERROR WITH NOWAIT
            Action<string>   onComplete)  // "THANH_CONG" | "DEADLOCK" | "LOI:..."
        {
            return Task.Run(() =>
            {
                using var conn = new SqlConnection(_connectionString);

                // Nhận log bước từng bước từ SP
                conn.InfoMessage += (_, e) =>
                {
                    foreach (SqlError err in e.Errors)
                        onLog?.Invoke($"[{DateTime.Now:HH:mm:ss.fff}]  {err.Message}");
                };
                conn.FireInfoMessageEventOnUserErrors = true;

                try
                {
                    conn.Open();
                    using var cmd = new SqlCommand(spName, conn)
                    {
                        CommandType    = CommandType.StoredProcedure,
                        CommandTimeout = 60
                    };
                    if (parameters != null) cmd.Parameters.AddRange(parameters);
                    cmd.ExecuteNonQuery();
                    onComplete?.Invoke("THANH_CONG");
                }
                catch (SqlException ex) when (ex.Number == 1205)
                {
                    onComplete?.Invoke($"DEADLOCK – Giao tác bị SQL Server chọn làm nạn nhân.\n{ex.Message}");
                }
                catch (SqlException ex)
                {
                    onComplete?.Invoke($"SQL_LOI [{ex.Number}]: {ex.Message}");
                }
                catch (Exception ex)
                {
                    onComplete?.Invoke($"LOI: {ex.Message}");
                }
            });
        }

        // ── Chạy SP reset dữ liệu mẫu về trạng thái cố định ─
        public void ResetDemoData(string spResetName)
            => DbHelper.ExecuteNonQuery(spResetName);
    }
}

