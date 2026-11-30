using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Controllers
{
    [ApiController]
    [Route("api/demo")]
    public class DemoController : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/demo/ping
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Demo", ok = true });

        // TODO: thêm endpoint, gọi qua Service tương ứng (không viết SQL tại đây)
    }
}
