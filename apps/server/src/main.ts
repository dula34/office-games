import { assertSafeConfig, loadConfig } from './config.js';
import { createServer } from './server.js';

const config = loadConfig();
assertSafeConfig(config);
const server = await createServer(config);

await server.start();
console.log(`Office Games server listening on port ${config.port}`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.stop().then(() => process.exit(0)));
}
