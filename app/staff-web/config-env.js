import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

function readEnv(name) {
  const path = new URL(name, import.meta.url);
  return existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
}

export function configEnv() {
  // File mẫu cung cấp mặc định cho checkout mới và CI; .env và biến tiến trình ghi đè.
  return { ...readEnv('.env.example'), ...readEnv('.env'), ...process.env };
}

export function portNumber(value, name) {
  if (!/^\d+$/.test(value ?? '') || Number(value) < 1 || Number(value) > 65535) {
    throw new Error(`${name} phải là số cổng từ 1 đến 65535.`);
  }
  return Number(value);
}
