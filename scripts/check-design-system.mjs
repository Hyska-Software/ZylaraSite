#!/usr/bin/env node
/**
 * Guarda do design system do site (DESIGN.md §3/§15).
 *
 * Regras verificadas em literais de `src` (ts/tsx; comentários ficam de fora
 * porque o parser do TypeScript os ignora):
 *  - nenhuma largura de borda nos quatro lados (`border`, `border-2`…);
 *    divisores direcionais (`border-t|b|l|r|x|y`, `divide-*`) continuam permitidos;
 *  - nenhum hex/rgba/hsl solto em componentes (tokens em globals.css/theme.ts,
 *    arte oficial em brand/ e bandeiras em LocaleSwitcher são exceções);
 *  - nenhuma receita legada de botão sólido (`bg-foreground`/`text-background`);
 *  - nenhum overline em caixa alta (`uppercase` em className);
 *  - nenhuma fonte arbitrária abaixo de 11px (`text-[9px]`, `text-[10px]`).
 *
 * Uso: node scripts/check-design-system.mjs
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const SRC = join(ROOT, 'src');

const ALLOW_RAW_COLORS = [
  'src\\lib\\theme.ts',
  'src/lib/theme.ts',
  'src\\components\\layout\\LocaleSwitcher.tsx',
  'src/components/layout/LocaleSwitcher.tsx',
  'src\\components\\brand\\',
  'src/components/brand/',
];

// Largura de borda nos quatro lados. Utilitários de cor (`border-border`) só
// pintam uma borda que já existe; o que fecha a moldura é `border`/`border-2`…
const BORDER_ALL_SIDES = /^border-(?:0|2|4|8|\[[^\]]+\])$/;
const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
const SMALL_TEXT = /^text-\[(?:[0-9](?:\.[0-9]+)?|10(?:\.[0-9]+)?)px\]$/;

const violations = [];

function isRawColorAllowed(file) {
  return ALLOW_RAW_COLORS.some((entry) => file.replaceAll('\\', '/').includes(entry.replaceAll('\\', '/')));
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }
  return out;
}

function lineCol(sourceFile, position) {
  const { line, character } = sourceFile.getLineAndCharacterOfPosition(position);
  return { line: line + 1, column: character + 1 };
}

function checkFile(file) {
  const rel = relative(ROOT, file).replaceAll('\\', '/');
  const source = readFileSync(file, 'utf8');
  const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, kind);
  const rawAllowed = isRawColorAllowed(rel);

  function report(position, message) {
    const { line, column } = lineCol(sourceFile, position);
    violations.push(`${rel}:${line}:${column}  ${message}`);
  }

  function checkChunk(text, position) {
    if (RAW_COLOR.test(text) && !rawAllowed) {
      report(position, `cor literal proibida em componente: "${text.match(RAW_COLOR)?.[0]}"`);
    }

    const tokens = text.split(/\s+/).filter(Boolean);
    for (const rawToken of tokens) {
      const token = rawToken.replace(/^[("'`]+|[)"'`,;]+$/g, '');
      if (!token) continue;

      if (token === 'border' || BORDER_ALL_SIDES.test(token)) {
        report(position, `utilidade border fechada proibida: "${token}" (use ui-card/ui-well/ring-inset ou divisor direcional)`);
      }

      if (/^bg-foreground(?:\/|$)/.test(token) || /^text-background(?:\/|$)/.test(token)) {
        report(position, `receita legada de botão sólido: "${token}" (use ui-btn-primary/ui-btn-capsule)`);
      }

      if (token === 'uppercase') {
        report(position, `overline em caixa alta proibido: "${token}" (labels em sentence case)`);
      }

      if (SMALL_TEXT.test(token)) {
        report(position, `fonte arbitrária abaixo de 11px: "${token}" (use text-2xs ou maior)`);
      }
    }
  }

  function visit(node) {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier
    ) {
      // Especificadores de módulo não são classes nem estilos.
      return;
    }

    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      checkChunk(node.text, node.getStart(sourceFile));
      return;
    }

    if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      checkChunk(node.text, node.getStart(sourceFile));
      return;
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
}

for (const file of walk(SRC)) checkFile(file);

if (violations.length > 0) {
  console.error(`✗ design system: ${violations.length} violação(ões):\n`);
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}

console.log('✓ design system: nenhuma utilidade border fechada, cor literal ou receita legada encontrada.');
