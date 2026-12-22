using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;

namespace CineMax.Api.Modules.TepAnh.Storage;

public sealed class R2Options
{
    public string? LocalDirectory { get; init; }
    public string AccountId { get; init; } = "";
    public string AccessKeyId { get; init; } = "";
    public string SecretAccessKey { get; init; } = "";
    public string BucketName { get; init; } = "";
    public string PublicUrl { get; init; } = "";
}

public sealed class KhoAnhR2(IOptions<R2Options> options) : IDisposable
{
    private readonly AmazonS3Client? client = TaoClient(options.Value);

    public bool DaCauHinh => client is not null || options.Value.LocalDirectory is { Length: > 0 };
    public string Bucket => options.Value.BucketName;

    public string LayUrlAnh(string objectKey) => $"{options.Value.PublicUrl.TrimEnd('/')}/{objectKey}";

    public Task TaiLenAsync(string objectKey, string loaiMime, Stream noiDung, CancellationToken cancellationToken)
    {
        if (options.Value.LocalDirectory is { Length: > 0 } directory)
            return SaveLocalAsync(LocalPath(directory, objectKey), noiDung, cancellationToken);

        var request = new PutObjectRequest
        {
            BucketName = Bucket,
            Key = objectKey,
            InputStream = noiDung,
            ContentType = loaiMime,
            AutoCloseStream = false,
            UseChunkEncoding = false,
            // R2 không hỗ trợ chế độ streaming SigV4 mà SDK chọn mặc định khi ghi object.
            DisablePayloadSigning = true,
            DisableDefaultChecksumValidation = true
        };
        request.Headers.CacheControl = "public, max-age=31536000, immutable";
        return client!.PutObjectAsync(request, cancellationToken);
    }

    public Task XoaAsync(string objectKey, CancellationToken cancellationToken)
    {
        if (options.Value.LocalDirectory is not { Length: > 0 } directory)
            return client!.DeleteObjectAsync(Bucket, objectKey, cancellationToken);

        if (!objectKey.StartsWith("seed/", StringComparison.Ordinal))
            File.Delete(LocalPath(directory, objectKey));
        return Task.CompletedTask;
    }

    private static string LocalPath(string directory, string key)
    {
        if (key.Split('/').Any(part => part is "" or "." or ".." || part.Contains('\\') || part.Contains(':'))
            || !key.EndsWith(".webp", StringComparison.Ordinal))
            throw new ArgumentException("Tên ảnh không hợp lệ.", nameof(key));
        return Path.Combine(directory, key);
    }

    private static async Task SaveLocalAsync(string path, Stream content, CancellationToken ct)
    {
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);
        await using var file = File.Open(path, FileMode.CreateNew, FileAccess.Write);
        await content.CopyToAsync(file, ct);
    }

    public void Dispose() => client?.Dispose();

    private static AmazonS3Client? TaoClient(R2Options config)
    {
        if (config.AccountId.Length != 32 || !config.AccountId.All(Uri.IsHexDigit) ||
            string.IsNullOrWhiteSpace(config.AccessKeyId) || config.AccessKeyId == "YOUR_ACCESS_KEY_ID" ||
            string.IsNullOrWhiteSpace(config.SecretAccessKey) || config.SecretAccessKey == "YOUR_SECRET_ACCESS_KEY" ||
            config.BucketName.Length is < 3 or > 63 || string.IsNullOrWhiteSpace(config.BucketName) ||
            !Uri.TryCreate(config.PublicUrl, UriKind.Absolute, out var publicUri) ||
            publicUri.Scheme != Uri.UriSchemeHttps || publicUri.Host == "pub-xxxxxxxx.r2.dev" ||
            publicUri.UserInfo.Length != 0 || publicUri.Query.Length != 0 || publicUri.Fragment.Length != 0)
            return null;

        return new AmazonS3Client(new BasicAWSCredentials(config.AccessKeyId, config.SecretAccessKey), new AmazonS3Config
        {
            ServiceURL = $"https://{config.AccountId}.r2.cloudflarestorage.com",
            AuthenticationRegion = "auto",
            ForcePathStyle = true,
            RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
            ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED,
            MaxErrorRetry = 1
        });
    }
}
