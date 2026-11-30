using Microsoft.AspNetCore.SignalR;

namespace CineMax.Api.Hubs
{
    /// <summary>Đẩy log realtime của giao dịch T1/T2 lên trang demo.</summary>
    public class DemoHub : Hub
    {
        public const string LogEvent = "log";   // client lắng nghe sự kiện này

        public Task JoinSession(string sessionId)
            => Groups.AddToGroupAsync(Context.ConnectionId, sessionId);
    }
}
