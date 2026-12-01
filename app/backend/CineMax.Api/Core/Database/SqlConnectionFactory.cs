using Microsoft.Data.SqlClient;

namespace CineMax.Api.Core.Database;

public sealed class SqlConnectionFactory(string connectionString)
{
    public SqlConnection CreateConnection() => new(connectionString);
}
