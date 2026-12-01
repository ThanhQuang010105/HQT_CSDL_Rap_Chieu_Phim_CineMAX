using CineMax.Api.Core.Database;
using CineMax.Api.Hubs;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddSignalR();

var app = builder.Build();

var connectionString = app.Configuration.GetConnectionString("CineMaxDB")
    ?? "Server=.;Database=CineMaxDB;Integrated Security=True;TrustServerCertificate=True;";
DbHelper.Initialize(connectionString);

app.MapControllers();
app.MapHub<DemoHub>("/hubs/demo");

app.Run();
