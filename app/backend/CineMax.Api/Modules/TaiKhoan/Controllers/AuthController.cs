using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.TaiKhoan.Controllers
{
    [ApiController]
    [Route("api/auth")]
    public class AuthController : ControllerBase
    {
        // TODO: POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me
        // Thay SessionManager (WinForms) bằng cookie authentication + claims (vai trò).
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Auth", ok = true });
    }
}
