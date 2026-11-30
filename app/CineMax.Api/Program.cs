using CineMax.Api.Core.Database;
using CineMax.Api.Hubs;

// "frontend" thay cho wwwroot mặc định
var builder = WebApplication.CreateBuilder(new WebApplicationOptions
{
    Args = args,
    WebRootPath = "frontend"
});

builder.Services.AddControllers();
builder.Services.AddSignalR();

var app = builder.Build();

var connectionString = app.Configuration.GetConnectionString("CineMaxDB")
    ?? "Server=.;Database=CineMaxDB;Integrated Security=True;TrustServerCertificate=True;";
DbHelper.Initialize(connectionString);

app.UseDefaultFiles();   // "/" -> frontend/index.html
app.UseStaticFiles();
app.MapControllers();
app.MapHub<DemoHub>("/hubs/demo");

app.Run();
