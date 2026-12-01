using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Quay.Controllers
{
    [ApiController]
    [Route("api/quay")]
    public class QuayController : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/quay/ping
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Quay", ok = true });

        // TODO: thêm endpoint, gọi qua Service tương ứng (không viết SQL tại đây)
    }
}
