// Starts the Next.js standalone server (next.config: output: 'standalone').
// Run `npm run build` first, then `npm run start:standalone`  (PORT=3000 npm run start:standalone to change the port).
import { cpSync, existsSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const root = process.cwd();
const standalone = resolve(root, '.next/standalone');

if (!existsSync(resolve(standalone, 'server.js'))) {
  console.error('Standalone build not found. Run `npm run build` first.');
  process.exit(1);
}

// The standalone folder does NOT include static assets. Without these two copies the page
// loads, but every /_next/static/* file (CSS and JS) returns 404.
const copyIfExists = (from: string, to: string): void => {
  if (existsSync(from)) cpSync(from, to, { recursive: true });
};
copyIfExists(resolve(root, 'public'), resolve(standalone, 'public'));
copyIfExists(resolve(root, '.next/static'), resolve(standalone, '.next/static'));

const port = process.env.PORT ?? '3000';

// First non-internal IPv4 address (works on macOS, Linux and Windows; no ipconfig/sed needed).
const lan = Object.values(networkInterfaces())
  .flat()
  .find((i) => i?.family === 'IPv4' && !i.internal)?.address;

// Next.js only prints colors when its stdout is a terminal. We pipe its output (to rewrite the
// banner), so ask for colors explicitly when our own stdout is a terminal.
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;

const child = spawn(process.execPath, ['server.js'], {
  cwd: standalone,
  stdio: ['inherit', 'pipe', 'inherit'],
  env: { ...process.env, PORT: port, HOSTNAME: '0.0.0.0', ...(useColor ? { FORCE_COLOR: '1' } : {}) },
});

// Show the real network address instead of 0.0.0.0 in Next.js's startup banner.
child.stdout.on('data', (chunk: Buffer) => {
  const text = chunk.toString();
  process.stdout.write(lan ? text.replaceAll('0.0.0.0', lan) : text);
});

for (const sig of ['SIGINT', 'SIGTERM'] as const) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
