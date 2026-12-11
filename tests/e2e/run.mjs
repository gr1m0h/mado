import { spawn } from 'node:child_process';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';

const here = fileURLToPath(new URL('.', import.meta.url));
const binary = fileURLToPath(new URL('../../mado', import.meta.url));
const cli = join(here, 'node_modules', '.bin', 'e2e');

function waitForURL(child) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const timer = setTimeout(() => finish(new Error('mado startup timed out')), 10_000);
    function finish(error, url) {
      clearTimeout(timer);
      child.stderr.off('data', onData);
      child.off('error', onError);
      child.off('exit', onExit);
      error ? reject(error) : resolve(url);
    }
    function onData(chunk) {
      buffer += chunk.toString();
      const match = buffer.match(/mado: (http:\/\/127\.0\.0\.1:\d+\/index\.md)\s/);
      if (match) finish(null, new URL(match[1]).origin);
    }
    function onError(error) { finish(error); }
    function onExit(code) { finish(new Error('mado exited before startup: ' + code)); }
    child.stderr.on('data', onData);
    child.once('error', onError);
    child.once('exit', onExit);
  });
}

function run(child) {
  return new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code, signal) => resolve(signal ? 1 : (code ?? 1)));
  });
}

async function stop(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  const exited = once(child, 'exit').catch(() => {});
  child.kill('SIGTERM');
  const timer = setTimeout(() => child.kill('SIGKILL'), 5_000);
  try { await exited; } finally { clearTimeout(timer); }
}

let server, runner, cancelled = false;
const onSignal = () => {
  cancelled = true;
  runner?.kill('SIGTERM');
  server?.kill('SIGTERM');
};
process.on('SIGINT', onSignal);
process.on('SIGTERM', onSignal);

const scratch = await mkdtemp(join(tmpdir(), 'mado-browser-e2e-'));
try {
  const fixtures = join(scratch, 'fixtures');
  await cp(join(here, 'fixtures'), fixtures, { recursive: true });
  const port = Number(process.env.MADO_E2E_PORT ?? '4649');
  if (!Number.isInteger(port) || port < 1024 || port > 65515) throw new Error('Invalid MADO_E2E_PORT');
  if (cancelled) throw new Error('Interrupted');
  server = spawn(binary, ['--no-open', '--host', '127.0.0.1', '--port', String(port), join(fixtures, 'index.md')], {
    cwd: here,
    env: { ...process.env, MADO_STATE_DIR: join(scratch, 'state'), MADO_CSS: '', MADO_WATCH: 'fsnotify' },
    stdio: ['ignore', 'inherit', 'pipe'],
  });
  server.stderr.on('data', chunk => process.stderr.write(chunk));
  const url = await waitForURL(server);
  if (new URL(url).port !== String(port)) throw new Error('Requested port is occupied; choose MADO_E2E_PORT.');
  if (cancelled) throw new Error('Interrupted');
  const args = process.argv.slice(2);
  const ai = args[0] === 'tests/mado.ai.e2e.ts';
  runner = spawn(cli, ['run', ...args], {
    cwd: here,
    env: { ...process.env, MADO_E2E_URL: url, MADO_E2E_FIXTURES: fixtures, MADO_E2E_AI: ai ? '1' : '0' },
    stdio: 'inherit',
  });
  const code = await run(runner);
  process.exitCode = cancelled ? 1 : code;
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await stop(runner);
  await stop(server);
  await rm(scratch, { recursive: true, force: true });
  process.off('SIGINT', onSignal);
  process.off('SIGTERM', onSignal);
}
