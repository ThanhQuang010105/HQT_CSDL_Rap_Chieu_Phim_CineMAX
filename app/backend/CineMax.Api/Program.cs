using Microsoft.AspNetCore.DataProtection;
using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication;
using CineMax.Api.Core.Database;
using CineMax.Api.Core.ThanhToan;
using CineMax.Api.Hubs;
using CineMax.Api.Modules.BaoCao.Repositories;
using CineMax.Api.Modules.BaoCao.Services;
using CineMax.Api.Modules.DatVe.Repositories;
using CineMax.Api.Modules.DatVe.Services;
using CineMax.Api.Modules.DichVu.Repositories;
using CineMax.Api.Modules.DichVu.Services;
using CineMax.Api.Modules.NhanSu.Repositories;
using CineMax.Api.Modules.NhanSu.Services;
using CineMax.Api.Modules.Quay.Repositories;
using CineMax.Api.Modules.Quay.Services;
using CineMax.Api.Modules.Rap.Repositories;
using CineMax.Api.Modules.Rap.Services;
using CineMax.Api.Modules.TaiKhoan.Controllers;
using CineMax.Api.Modules.TaiKhoan.Repositories;
using CineMax.Api.Modules.TaiKhoan.Services;
using CineMax.Api.Modules.TepAnh.Repositories;
using CineMax.Api.Modules.TepAnh.Services;
using CineMax.Api.Modules.TepAnh.Storage;
using Microsoft.AspNetCore.Authentication.Cookies;

var builder = WebApplication.CreateBuilder(args);

if (builder.Configuration["DataProtection:KeyPath"] is { Length: > 0 } keyPath)
    builder.Services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(keyPath));
builder.Services.AddSingleton(ResendTicketOptions.Load(builder.Configuration, builder.Environment.ContentRootPath));
builder.Services.AddHttpClient<ResendTicketEmail>(client => client.Timeout = TimeSpan.FromSeconds(20));
builder.Services.AddHostedService<TicketEmailBackgroundService>();
builder.Services.AddControllers();
builder.Services.AddScoped<CineMax.Api.Modules.CumRap.CumRapRepository>();
builder.Services.AddSignalR();
if (builder.Environment.IsDevelopment())
{
    // Đặt vé online và quầy có hai DTO HuyVeRequest với nội dung khác nhau.
    builder.Services.AddSwaggerGen(options =>
        options.CustomSchemaIds(type => type == typeof(CineMax.Api.Modules.Quay.DTOs.HuyVeRequest)
            ? "QuayHuyVeRequest" : type.Name));
}

builder.Services.AddScoped<RapRepository>();
builder.Services.AddScoped<RapService>();
builder.Services.AddScoped<BaoCaoDoanhThuRepository>();
builder.Services.AddScoped<BaoCaoDoanhThuService>();
builder.Services.AddScoped<KhoRepository>();
builder.Services.AddScoped<KhoService>();

builder.Services.AddScoped<ThamSoRepository>();
builder.Services.AddScoped<ThamSoService>();

builder.Services.AddScoped<NhanSuRepository>();
builder.Services.AddHostedService<TuPhanCaBackgroundService>();

builder.Services.AddScoped<DanhMucRepository>();
builder.Services.AddScoped<PhieuDichVuRepository>();
builder.Services.AddScoped<PhieuDichVuService>();
builder.Services.AddHostedService<PhieuQuayQuaHanBackgroundService>();
builder.Services.AddScoped<DatVeRepository>();
builder.Services.AddScoped<DatVeService>();
builder.Services.AddScoped<DichVuKemVeRepository>();
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddSingleton<MaXacMinhKhach>();
builder.Services.AddScoped<HoSoKhachRepository>();
builder.Services.AddScoped<HoSoKhachService>();
builder.Services.AddScoped<DichVuKemVeService>();
builder.Services.AddScoped<DonMonOnlineRepository>();
builder.Services.AddScoped<DonMonOnlineService>();
builder.Services.AddHostedService<DonMonOnlineBackgroundService>();
builder.Services.AddScoped<HuyPhieuOnlineRepository>();
builder.Services.AddScoped<HuyPhieuOnlineService>();
builder.Services.AddScoped<ThanhToanOnlineRepository>();
builder.Services.AddScoped<ThanhToanOnlineService>();
builder.Services.AddScoped<HuyVeService>();
builder.Services.AddScoped<IHuyVeService>(sp => sp.GetRequiredService<HuyVeService>());
builder.Services.AddSingleton<ICongHoanVe>(sp => new CongHoanVeGiaLap(
    sp.GetRequiredService<ICongThanhToan>(),
    CongThanhToanGiaLap.ThuMucMacDinh(builder.Configuration, builder.Environment)));
builder.Services.AddHostedService<DoiSoatHoanVeBackgroundService>();
builder.Services.AddScoped<HoanTreService>();
builder.Services.AddHostedService<HoanTreBackgroundService>();
builder.Services.AddHostedService<DonDepGiuChoBackgroundService>();
builder.Services.AddOptions<R2Options>().BindConfiguration("R2");
builder.Services.AddSingleton<KhoAnhR2>();
builder.Services.AddScoped<TepAnhRepository>();
builder.Services.AddScoped<TepAnhService>();

// Quầy bán vé + ưu đãi (TV3). Job nền BV7 tự hủy phiếu quầy quá hạn (Quay:ChuKyTuHuyPhieuGiay, 0 = tắt).
builder.Services.AddScoped<QuayRepository>();
builder.Services.AddScoped<QuayService>();

// Cổng thanh toán giả lập dùng chung (QR/Thẻ/Ví điện tử; không dùng cho tiền mặt). Singleton: mọi request
// dùng chung một khóa và một tệp giao dịch (CongThanhToanGiaLap:ThuMucDuLieu, mặc định App_Data/cong-thanh-toan-gia-lap).
builder.Services.AddSingleton<ICongThanhToan>(_ =>
    new CongThanhToanGiaLap(CongThanhToanGiaLap.ThuMucMacDinh(builder.Configuration, builder.Environment)));
builder.Services.AddHostedService<TuHuyPhieuQuaHanService>();

// Đăng nhập nhân viên: cookie + claims (vai trò). API trả 401/403 thay vì chuyển hướng trang.
builder.Services.AddScoped<TaiKhoanRepository>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "cinemax.nv";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
        options.Events.OnValidatePrincipal = async ctx =>
        {
            var repository = ctx.HttpContext.RequestServices.GetRequiredService<TaiKhoanRepository>();
            var principal = ctx.Principal;
            if (principal != null && int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id))
            {
                int? maCumRap = int.TryParse(principal.FindFirstValue(AuthController.ClaimMaCumRap), out var rap) ? rap : null;
                int? maPhanCong = int.TryParse(principal.FindFirstValue(AuthController.ClaimMaPhanCong), out var ca) ? ca : null;
                Guid? dauPhien = Guid.TryParse(principal.FindFirstValue(AuthController.ClaimDauPhien), out var stamp) ? stamp : null;
                var nghiepVu = await repository.LayLoaiNghiepVuTrongPhienAsync(id, maCumRap, maPhanCong, dauPhien, ctx.HttpContext.RequestAborted);
                if (nghiepVu != null && AuthService.LayVaiTro(nghiepVu) is { } vaiTro && principal.IsInRole(vaiTro.ToString()))
                    return;
            }

            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(ctx.Scheme.Name);
        };
        options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
        options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
    })
    .AddCookie(AuthController.CustomerScheme, options =>
    {
        options.Cookie.Name = "cinemax.kh";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
        options.ExpireTimeSpan = TimeSpan.FromHours(12);
        options.SlidingExpiration = true;
        options.Events.OnValidatePrincipal = async ctx =>
        {
            var repository = ctx.HttpContext.RequestServices.GetRequiredService<TaiKhoanRepository>();
            var principal = ctx.Principal;
            if (principal != null && int.TryParse(principal.FindFirstValue(ClaimTypes.NameIdentifier), out var id) && id > 0)
            {
                var ten = principal.FindFirstValue(AuthController.ClaimTenDangNhap);
                var kh = ten is null ? null : await repository.LayKhachHangTheoTenDangNhapAsync(ten, ctx.HttpContext.RequestAborted);
                if (kh is { TrangThaiTaiKhoan: "Hoạt động" } && kh.MaKhachHang == id &&
                    principal.FindFirstValue(AuthController.ClaimDauPhien) == KhachHangDto.TaoDau(kh.MatKhauMaHoa))
                    return;
            }

            ctx.RejectPrincipal();
            await ctx.HttpContext.SignOutAsync(ctx.Scheme.Name);
        };
        options.Events.OnRedirectToLogin = ctx => { ctx.Response.StatusCode = StatusCodes.Status401Unauthorized; return Task.CompletedTask; };
        options.Events.OnRedirectToAccessDenied = ctx => { ctx.Response.StatusCode = StatusCodes.Status403Forbidden; return Task.CompletedTask; };
    });
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(options =>
{
    options.AddPolicy("ho-so-khach", context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "local",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 30, Window = TimeSpan.FromMinutes(1) }));
    options.AddPolicy("doi-mat-khau", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5, Window = TimeSpan.FromMinutes(15), QueueLimit = 0,
            }));
    options.OnRejected = async (context, ct) =>
    {
        context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry))
            context.HttpContext.Response.Headers.RetryAfter =
                Math.Ceiling(retry.TotalSeconds).ToString(System.Globalization.CultureInfo.InvariantCulture);
        await context.HttpContext.Response.WriteAsJsonAsync(
            new { message = "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau." }, ct);
    };
});

var app = builder.Build();

var connectionString = app.Configuration.GetConnectionString("CineMaxDB")
    ?? "Server=.;Database=CineMaxDB;Integrated Security=True;TrustServerCertificate=True;";
DbHelper.Initialize(connectionString);

if (app.Configuration["R2:LocalDirectory"] is { Length: > 0 } uploads)
{
    Directory.CreateDirectory(uploads);
    app.UseStaticFiles(new StaticFileOptions
    {
        RequestPath = "/media",
        FileProvider = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(uploads)
    });
}

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHub<DemoHub>("/hubs/demo");

app.Run();
