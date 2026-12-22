param()
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [Text.Encoding]::UTF8
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$connection = [Data.SqlClient.SqlConnection]::new($env:CINEMAX_SEED_CONNECTION_STRING)
try {
    $connection.Open()
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 60
    $command.CommandText = [Console]::In.ReadToEnd()
    $reader = $command.ExecuteReader()
    do {
        while ($reader.Read()) {
            $values = for ($i = 0; $i -lt $reader.FieldCount; $i++) { $reader.GetValue($i).ToString() }
            [Console]::WriteLine(($values -join ' | '))
        }
    } while ($reader.NextResult())
    $reader.Dispose()
} finally {
    $connection.Dispose()
}
