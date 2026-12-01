import { HubConnectionBuilder } from '@microsoft/signalr';

export async function connectDemoHub(sessionId, onLog) {
  const connection = new HubConnectionBuilder().withUrl('/hubs/demo').withAutomaticReconnect().build();
  connection.on('log', onLog);
  const join = () => connection.invoke('JoinSession', sessionId);
  connection.onreconnected(join);
  await connection.start();
  try {
    await join();
    return connection;
  } catch (error) {
    await connection.stop();
    throw error;
  }
}
