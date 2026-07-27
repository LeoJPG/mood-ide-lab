'use strict';

const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const root = path.resolve(__dirname, '..');
const errors = [];

function readJson(relative) {
  try {
    return JSON.parse(fs.readFileSync(path.join(root, relative), 'utf8'));
  } catch (error) {
    errors.push(`${relative}: ${error.message}`);
    return null;
  }
}

function requireFile(relative, owner) {
  if (!relative || /^(synth:|https?:)/.test(relative)) return;
  if (!fs.existsSync(path.resolve(root, relative))) errors.push(`${owner}: missing ${relative}`);
}

const pkg = readJson('package.json');
if (pkg) {
  requireFile(pkg.main, 'package.main');
  requireFile(pkg.icon, 'package.icon');
  for (const contribution of pkg.contributes.themes || []) { requireFile(contribution.path, `theme ${contribution.label}`); readJson(contribution.path); }
  for (const contribution of pkg.contributes.iconThemes || []) { requireFile(contribution.path, `icon theme ${contribution.id}`); readJson(contribution.path); }
  for (const contribution of pkg.contributes.productIconThemes || []) { requireFile(contribution.path, `product theme ${contribution.id}`); readJson(contribution.path); }
  for (const container of pkg.contributes.viewsContainers?.activitybar || []) requireFile(container.icon, `view container ${container.id}`);
}

for (const file of [
  'collections/breakcore/collection.json',
  'schemas/collection.schema.json',
  'packages/themes/breakcore-afterglow-color-theme.json',
  'packages/themes/toybox-plastic-color-theme.json',
  'packages/themes/kawaii-ribbon-color-theme.json',
  'packages/themes/dreamcore-skyroom-color-theme.json',
  'packages/themes/lavender-focus-color-theme.json',
  'packages/themes/2000s-web-gloss-color-theme.json',
  'packages/themes/pocket-console-color-theme.json',
  'packages/themes/syntaxes/mood-todo.injection.json',
  'packages/icon-themes/breakcore-file-icon-theme.json',
  'packages/product-icons/breakcore-product-icon-theme.json'
]) readJson(file);

for (const directory of fs.readdirSync(path.join(root, 'collections'), { withFileTypes: true }).filter(entry => entry.isDirectory())) {
  const relative = path.join('collections', directory.name, 'collection.json');
  const collection = readJson(relative);
  if (!collection) continue;
  for (const asset of Object.values(collection.assets || {})) {
    if (!asset.startsWith('synth:')) requireFile(path.join('collections', directory.name, asset), `collection ${collection.id}`);
  }
}

for (const contribution of pkg?.contributes?.productIconThemes || []) {
  const productTheme = readJson(contribution.path);
  if (productTheme) {
    for (const font of productTheme.fonts || []) {
      for (const source of font.src || []) requireFile(path.join(path.dirname(contribution.path), source.path), `product font ${font.id}`);
    }
  }
}

for (const contribution of pkg?.contributes?.iconThemes || []) {
  const iconTheme = readJson(contribution.path);
  if (iconTheme) {
    for (const font of iconTheme.fonts || []) {
      for (const source of font.src || []) requireFile(path.join(path.dirname(contribution.path), source.path), `file icon font ${font.id}`);
    }
  }
}

const extensionFile = path.join(root, 'packages/companion-extension/src/extension.js');
const syntax = cp.spawnSync(process.execPath, ['--check', extensionFile], { encoding: 'utf8' });
if (syntax.status !== 0) errors.push(`extension.js syntax: ${syntax.stderr.trim()}`);

if (errors.length) {
  console.error(`Validation failed (${errors.length})\n- ${errors.join('\n- ')}`);
  process.exit(1);
}

console.log('Mood IDE Lab validation passed.');
