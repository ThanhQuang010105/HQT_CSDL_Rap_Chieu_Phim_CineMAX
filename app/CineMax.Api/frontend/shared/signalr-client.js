// Cần thư viện @microsoft/signalr đặt ở frontend/lib/signalr.min.js và nạp trước file này.
function connectDemoHub(onLog) {
  const conn = new signalR.HubConnectionBuilder().withUrl('/hubs/demo').withAutomaticReconnect().build();
  conn.on('log', onLog);               // onLog({ phien: 'T1', noiDung: '...' })
  conn.start().catch(console.error);
  return conn;
}
