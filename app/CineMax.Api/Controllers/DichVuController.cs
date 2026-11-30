using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Controllers
{
    [ApiController]
    [Route("api/dichvu")]
    public class DichVuController : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/dichvu/ping
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "DichVu", ok = true });

        // TODO: thêm endpoint, gọi qua Service tương ứng (không viết SQL tại đây)
    }
}
