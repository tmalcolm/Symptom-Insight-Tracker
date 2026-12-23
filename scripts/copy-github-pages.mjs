import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspaceRoot = fileURLToPath(new URL('../', import.meta.url));
const buildDirectory = path.join(
  workspaceRoot,
  'artifacts/simple-symptom-tracker/dist/public',
);
const siteFiles = [
  'index.html',
  'favicon.svg',
  'manifest.webmanifest',
  'robots.txt',
  'sw.js',
];

for (const file of siteFiles) {
  await cp(path.join(buildDirectory, file), path.join(workspaceRoot, file));
}

const sourceAssets = path.join(buildDirectory, 'assets');
const targetAssets = path.join(workspaceRoot, 'assets');
await mkdir(targetAssets, { recursive: true });

for (const file of await readdir(targetAssets)) {
  if (/^index-[\w-]+\.(?:js|css)$/.test(file)) {
    await rm(path.join(targetAssets, file), { force: true });
  }
}

await cp(sourceAssets, targetAssets, { recursive: true, force: true });
console.log('GitHub Pages site copied to the repository root.');
