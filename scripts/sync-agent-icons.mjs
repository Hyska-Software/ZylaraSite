#!/usr/bin/env node
/**
 * Copia os 16 ícones dos agentes de `Assets/` para `public/agents/`.
 *
 * Os arquivos de `Assets/` são a fonte da verdade (gerados por
 * `Assets/generate.mjs` a partir do motor de avatares do app). O Next só serve
 * arquivos estáticos que estejam em `public/`, então este script mantém a cópia
 * pública em sincronia e valida que cada SVG declara o próprio
 * `data-agent-icon`.
 *
 * Uso:
 *   node scripts/sync-agent-icons.mjs           # copia Assets/*.svg → public/agents/
 *   node scripts/sync-agent-icons.mjs --check   # falha se a cópia estiver ausente ou diferente
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const SOURCE_DIR = join(ROOT, 'Assets');
const TARGET_DIR = join(ROOT, 'public', 'agents');
const EXPECTED_COUNT = 16;
const checkOnly = process.argv.includes('--check');

const iconFiles = existsSync(SOURCE_DIR)
  ? readdirSync(SOURCE_DIR)
      .filter((name) => name.endsWith('.svg') && name !== 'preview.svg')
      .sort()
  : [];

const failures = [];

if (iconFiles.length !== EXPECTED_COUNT) {
  failures.push(`esperava ${EXPECTED_COUNT} SVGs em Assets/, encontrei ${iconFiles.length}`);
}

const icons = [];

for (const file of iconFiles) {
  const id = file.slice(0, -'.svg'.length);
  const sourcePath = join(SOURCE_DIR, file);
  const source = readFileSync(sourcePath, 'utf8');

  if (!source.includes('<svg')) {
    failures.push(`Assets/${file}: não parece um SVG`);
    continue;
  }

  if (!source.includes(`data-agent-icon="${id}"`)) {
    failures.push(`Assets/${file}: data-agent-icon não corresponde ao nome do arquivo`);
    continue;
  }

  const targetPath = join(TARGET_DIR, file);
  const current = existsSync(targetPath) ? readFileSync(targetPath, 'utf8') : null;

  if (checkOnly) {
    if (current === null) {
      failures.push(`public/agents/${file}: ausente (rode node scripts/sync-agent-icons.mjs)`);
    } else if (current !== source) {
      failures.push(`public/agents/${file}: diferente de Assets/${file}`);
    }
  } else if (current !== source) {
    mkdirSync(TARGET_DIR, { recursive: true });
    writeFileSync(targetPath, source);
  }

  icons.push(id);
}

if (!checkOnly && existsSync(TARGET_DIR)) {
  const allowed = new Set(iconFiles);
  for (const file of readdirSync(TARGET_DIR)) {
    if (file.endsWith('.svg') && !allowed.has(file)) {
      failures.push(`public/agents/${file}: SVG sem origem em Assets/`);
    }
  }
}

if (failures.length > 0) {
  console.error(`\nÍcones dos agentes fora de sincronia (${failures.length} problema(s)):`);
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}

console.log(
  checkOnly
    ? `Ícones dos agentes em sincronia: ${icons.length} SVGs em public/agents/.`
    : `Ícones dos agentes publicados em public/agents/ (${icons.length} SVGs).`,
);
