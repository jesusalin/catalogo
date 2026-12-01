/**
 * Ejecuta las pruebas de integración en Node (sin navegador):
 * empaqueta test/integration/*.test.mjs con esbuild (viene con Vite) reemplazando Firebase por la versión falsa.
 */
import { build } from 'esbuild';
import { readdirSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const fake = (f) => path.join(here, 'fake-firebase', `${f}.js`);
const outDir = path.join(here, '.integration-out');

// localStorage mínimo para el Firebase falso.
globalThis.localStorage = {
  data: {},
  getItem(k) { return this.data[k] ?? null; },
  setItem(k, v) { this.data[k] = String(v); },
  removeItem(k) { delete this.data[k]; },
};

const files = readdirSync(path.join(here, 'integration')).filter((f) => f.endsWith('.test.mjs'));
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

let failed = false;
for (const f of files) {
  console.log(`\n▶ ${f}`);
  const outfile = path.join(outDir, f);
  await build({
    entryPoints: [path.join(here, 'integration', f)],
    bundle: true,
    platform: 'node',
    format: 'esm',
    outfile,
    logLevel: 'error',
    alias: { 'firebase/app': fake('app'), 'firebase/auth': fake('auth'), 'firebase/firestore': fake('firestore') },
    define: {
      'import.meta.env': JSON.stringify({
        VITE_FIREBASE_API_KEY: 'test', VITE_FIREBASE_AUTH_DOMAIN: 'test', VITE_FIREBASE_PROJECT_ID: 'test',
        VITE_FIREBASE_STORAGE_BUCKET: 'test', VITE_FIREBASE_MESSAGING_SENDER_ID: '0', VITE_FIREBASE_APP_ID: 'test',
      }),
    },
  });
  try {
    await import(pathToFileURL(outfile).href);
  } catch (e) {
    failed = true;
    console.error(e);
  }
}
rmSync(outDir, { recursive: true, force: true });
if (failed || process.exitCode) process.exit(1);
