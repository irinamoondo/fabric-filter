import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(resolve(rootDir, 'manifest.json'), 'utf8'));

const extDistDir = resolve(rootDir, 'dist/extension');
const extIconsDir = resolve(extDistDir, 'icons');
const userScriptDistDir = resolve(rootDir, 'dist/userscript');

mkdirSync(extIconsDir, { recursive: true });
mkdirSync(userScriptDistDir, { recursive: true });

const matchPatterns = manifest.content_scripts.flatMap((cs) => cs.matches);
const userscriptHeader = [
  '// ==UserScript==',
  `// @name         ${manifest.name}`,
  '// @namespace    https://fabric-filter.local',
  `// @version      ${pkg.version}`,
  `// @description  ${manifest.description}`,
  ...matchPatterns.map((m) => `// @match        ${m}`),
  '// @run-at       document-idle',
  '// @grant        none',
  '// ==/UserScript==',
  '',
].join('\n');

const browserCommon = {
  bundle: true,
  format: 'iife',
  target: ['chrome114', 'safari16'],
  sourcemap: false,
  minify: false,
  logLevel: 'info',
};

const isWatch = process.argv.includes('--watch');

function copyStaticAssets() {
  copyFileSync(resolve(rootDir, 'manifest.json'), resolve(extDistDir, 'manifest.json'));
  copyFileSync(resolve(rootDir, 'src/popup/popup.html'), resolve(extDistDir, 'popup.html'));
  for (const sz of [16, 48, 128]) {
    copyFileSync(
      resolve(rootDir, `assets/icons/icon${sz}.png`),
      resolve(extIconsDir, `icon${sz}.png`)
    );
  }
}

async function buildAll() {
  copyStaticAssets();

  const contentOpts = {
    ...browserCommon,
    entryPoints: [resolve(rootDir, 'src/content.ts')],
    outfile: resolve(extDistDir, 'content.js'),
  };

  const popupOpts = {
    ...browserCommon,
    entryPoints: [resolve(rootDir, 'src/popup/popup.ts')],
    outfile: resolve(extDistDir, 'popup.js'),
  };

  const userscriptOpts = {
    ...browserCommon,
    entryPoints: [resolve(rootDir, 'src/content.ts')],
    outfile: resolve(userScriptDistDir, 'fabric-filter.user.js'),
    banner: { js: userscriptHeader },
  };

  if (isWatch) {
    const contexts = await Promise.all([
      esbuild.context(contentOpts),
      esbuild.context(popupOpts),
      esbuild.context(userscriptOpts),
    ]);
    await Promise.all(contexts.map((c) => c.watch()));
    console.log('Watching for changes...');
    return;
  }

  await Promise.all([
    esbuild.build(contentOpts),
    esbuild.build(popupOpts),
    esbuild.build(userscriptOpts),
  ]);

  writeFileSync(
    resolve(extDistDir, 'BUILD_INFO.txt'),
    `Built ${manifest.name} v${pkg.version} at ${new Date().toISOString()}\n`
  );

  console.log('\nBuild complete:');
  console.log(`  Chrome / Safari MV3 Extension : ${extDistDir}`);
  console.log(`  Safari / Chrome Userscript    : ${resolve(userScriptDistDir, 'fabric-filter.user.js')}`);
}

buildAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
