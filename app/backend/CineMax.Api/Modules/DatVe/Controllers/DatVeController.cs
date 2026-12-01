using Microsoft.AspNetCore.Mvc;

namespace CineMax.Api.Modules.DatVe.Controllers
{
    [ApiController]
    [Route("api/datve")]
    public class DatVeController : ControllerBase
    {
        // Kiểm tra nhanh: GET /api/datve/ping
        [HttpGet("ping")]
        public IActionResult Ping() => Ok(new { module = "DatVe", ok = true });

        // TODO: thêm endpoint, gọi qua Service tương ứng (không viết SQL tại đây)
    }
}
