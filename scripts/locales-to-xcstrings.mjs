#!/usr/bin/env node
// Turns the shared UI labels in /locales into the iOS app's String Catalog.
// English is the source: every English key becomes a string, and each other
// language adds the keys its file has. Placeholders stay as {name}; the app
// fills them in by name, like the web app does.
//
//   node scripts/locales-to-xcstrings.mjs [localesDir] [outFile]
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Builds the catalog from { code: { key: text } }. */
export function toXcstrings(files) {
  const english = files.en ?? {};
  const codes = Object.keys(files).sort();
  const strings = {};
  for (const key of Object.keys(english).sort()) {
    const localizations = {};
    for (const code of codes) {
      const value = files[code][key];
      if (typeof value === 'string') localizations[code] = { stringUnit: { state: 'translated', value } };
    }
    strings[key] = { extractionState: 'manual', localizations };
  }
  return { sourceLanguage: 'en', strings, version: '1.0' };
}

/** The catalog as Xcode writes it: two-space JSON with a trailing newline. */
export function serialize(catalog) {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

function readLocales(dir) {
  const files = {};
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json'))) {
    files[basename(name, '.json')] = JSON.parse(readFileSync(join(dir, name), 'utf8'));
  }
  return files;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dir = 'locales', out = 'ios/PickAFlick/Resources/Localizable.xcstrings'] = process.argv.slice(2);
  writeFileSync(out, serialize(toXcstrings(readLocales(dir))));
  console.log(`Wrote ${out}`);
}
