import { buildApp } from './adapters/http/app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const app = buildApp();

await app.listen({ port: config.port, host: '0.0.0.0' });
console.log(`Office Games server listening on port ${config.port}`);
