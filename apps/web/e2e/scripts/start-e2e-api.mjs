import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const apiDir = path.resolve(__dirname, '../../../api');

const child = spawn(
  process.platform === 'win32' ? 'npx.cmd' : 'npx',
  ['tsx', 'src/server.ts'],
  {
    cwd: apiDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: '5050',
      CLIENT_ORIGIN: 'http://localhost:5175',
      API_BASE_URL: 'http://localhost:5050',
      MONGODB_URI: '',
      USE_MEMORY_DB: 'true',
      AUTO_SEED_DEMO: 'true',
      DEMO_MODE: 'true',
      FLIGHT_PROVIDER: 'demo',
      HOTEL_PROVIDER: 'demo',
      TRAIN_PROVIDER: 'demo',
      BUS_PROVIDER: 'demo',
      CAB_PROVIDER: 'demo',
      PAYMENT_PROVIDER: 'demo',
      EMAIL_PROVIDER: 'demo',
      AI_PROVIDER: 'fallback',
      LOG_LEVEL: 'warn',
    },
  }
);

process.on('SIGTERM', () => child.kill('SIGTERM'));
process.on('SIGINT', () => child.kill('SIGINT'));
child.on('exit', (code) => process.exit(code ?? 0));
