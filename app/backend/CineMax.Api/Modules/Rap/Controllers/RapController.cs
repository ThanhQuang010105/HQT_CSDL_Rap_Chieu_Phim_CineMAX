using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.Rap.Controllers
{
    [ApiController]
    [Route("api/rap")]
    public class RapController : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/rap/ping
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "Rap", ok = true });

        // TODO: thêm endpoint, gọi qua Service tương ứng (không viết SQL tại đây)
    }
}
