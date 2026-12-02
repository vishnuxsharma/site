// Checks that the office and the Act stay in sync with content/profile.json.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const profile = JSON.parse(readFileSync(new URL('../content/profile.json', import.meta.url), 'utf8'));
const world = readFileSync(new URL('../src/scripts/office/world.ts', import.meta.url), 'utf8');
const panels = readFileSync(new URL('../src/scripts/office/panels.ts', import.meta.url), 'utf8');

test('every bilingual field has both English and French', () => {
  const walk = (node, path) => {
    if (Array.isArray(node)) return node.forEach((n, i) => walk(n, `${path}[${i}]`));
    if (node && typeof node === 'object') {
      if ('en' in node) assert.ok('fr' in node, `${path} has "en" but no "fr"`);
      for (const [k, v] of Object.entries(node)) if (k !== 'personal') walk(v, `${path}.${k}`);
    }
  };
  walk(profile, 'profile');
});

test('every amendment points at a real section', () => {
  const ids = new Set([
    ...profile.experience.map((x) => x.id),
    ...profile.ventures.map((x) => x.id),
    ...(profile.research || []).map((x) => x.id),
    ...profile.education.map((x) => x.id),
  ]);
  for (const a of profile.amendments) assert.ok(ids.has(a.ref), `amendment ${a.cite} → missing #${a.ref}`);
});

test('every highlight points at a real section', () => {
  const ids = new Set([
    ...profile.experience.map((x) => x.id),
    ...profile.ventures.map((x) => x.id),
    'languages',
  ]);
  for (const h of profile.highlights) assert.ok(ids.has(h.ref), `highlight ${h.value} → missing #${h.ref}`);
});

test('every object in the office opens a panel that exists', () => {
  const used = [...world.matchAll(/panel: '([a-z]+)'/g)].map((m) => m[1]);
  assert.ok(used.length >= 10, 'expected at least 10 interactive objects');
  const defined = new Set([...panels.matchAll(/case '([a-z]+)':/g)].map((m) => m[1]));
  for (const p of used) assert.ok(defined.has(p), `office object uses panel "${p}" which panels.ts does not define`);
});

test('section numbers are unique and in order', () => {
  const nums = [...profile.experience, ...profile.ventures].map((x) => x.section);
  assert.deepEqual(nums, [...nums].sort((a, b) => a - b));
  assert.equal(new Set(nums).size, nums.length);
});

test('the Re-Fill definition cites the right section', () => {
  const refill = profile.ventures.find((v) => v.id === 'refill');
  const def = profile.definitions.find((d) => d.term.en === 'Re-Fill');
  assert.match(def.en, new RegExp(`section ${refill.section}\\.`));
  assert.match(def.fr, new RegExp(`article ${refill.section}\\.`));
});
