import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toXcstrings, serialize } from './locales-to-xcstrings.mjs';

const files = {
  en: { 'home.create': 'Create a session', 'join.notFound': 'There is no session with code {code}.' },
  nl: { 'join.notFound': 'Er is geen sessie met code {code}.' },
};

test('includes every English key with an en localization', () => {
  const catalog = toXcstrings(files);
  assert.equal(catalog.sourceLanguage, 'en');
  assert.deepEqual(Object.keys(catalog.strings), ['home.create', 'join.notFound']);
  assert.equal(catalog.strings['home.create'].localizations.en.stringUnit.value, 'Create a session');
  assert.equal(catalog.strings['home.create'].localizations.en.stringUnit.state, 'translated');
  assert.equal(catalog.strings['home.create'].extractionState, 'manual');
});

test('adds a language only for the keys its file has', () => {
  const catalog = toXcstrings(files);
  assert.equal(catalog.strings['home.create'].localizations.nl, undefined);
  assert.equal(catalog.strings['join.notFound'].localizations.nl.stringUnit.value, 'Er is geen sessie met code {code}.');
});

test('keeps {name} placeholders verbatim', () => {
  const catalog = toXcstrings(files);
  assert.match(catalog.strings['join.notFound'].localizations.en.stringUnit.value, /\{code\}/);
});

test('ignores keys English does not have', () => {
  const catalog = toXcstrings({ en: { a: 'A' }, nl: { a: 'A', stale: 'Oud' } });
  assert.deepEqual(Object.keys(catalog.strings), ['a']);
});

test('is byte-stable', () => {
  const shuffled = { nl: files.nl, en: { 'join.notFound': files.en['join.notFound'], 'home.create': files.en['home.create'] } };
  assert.equal(serialize(toXcstrings(files)), serialize(toXcstrings(shuffled)));
  assert.ok(serialize(toXcstrings(files)).endsWith('}\n'));
});
