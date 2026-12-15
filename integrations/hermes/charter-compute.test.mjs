// Keeps the Hermes skill honest against the CLI it teaches. Runs on its own:
//   node --test integrations/hermes/charter-compute.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const skill = readFileSync(join(here, 'charter-compute', 'SKILL.md'), 'utf8');
const readme = readFileSync(join(here, 'README.md'), 'utf8');
const cli = readFileSync(join(root, 'mcp', 'src', 'cli.ts'), 'utf8');
const mcpPkg = JSON.parse(readFileSync(join(root, 'mcp', 'package.json'), 'utf8'));

const usage = cli.match(/export const USAGE = `([\s\S]*?)`;/)[1];

// command -> flags, read out of the usage text lines
const commands = new Map();
for (const line of usage.split('\n')) {
  const m = line.match(/^\s+charter-mcp\s+([a-z-]+)\b(.*)$/);
  if (!m) continue;
  const flags = [...m[2].matchAll(/--([a-z-]+)/g)].map((f) => f[1]);
  commands.set(m[1], new Set([...(commands.get(m[1]) ?? []), ...flags]));
}
const paid = new Set(
  [...usage.matchAll(/charter-mcp\s+([a-z-]+)[^\n]*\n?\s*PAID/g)].map((m) => m[1]),
);

const shown = (doc) => [...doc.matchAll(/charter-mcp@([\d.]+)\s+([a-z-]+)((?:\s+--?[^\s`]+)*)/g)];

test('the pinned charter-mcp version is the version mcp/ publishes', () => {
  for (const doc of [skill, readme]) {
    const pins = [...doc.matchAll(/charter-mcp@([\d.]+)/g)].map((m) => m[1]);
    assert.ok(pins.length > 0, 'no charter-mcp pin shown');
    for (const pin of pins) assert.equal(pin, mcpPkg.version);
  }
});

test('every command and flag shown exists in the CLI usage', () => {
  for (const doc of [skill, readme]) {
    for (const [, , cmd, rest] of shown(doc)) {
      assert.ok(commands.has(cmd), `unknown command ${cmd}`);
      for (const flag of rest.matchAll(/--([a-z-]+)/g)) {
        assert.ok(commands.get(cmd).has(flag[1]), `${cmd} has no --${flag[1]}`);
      }
    }
  }
});

test('the whole flow is shown, free checks before any paid command', () => {
  const order = shown(skill).map((m) => m[2]);
  for (const cmd of ['offers', 'wallet', 'run-python', 'fetch', 'rent-home', 'lease', 'extend', 'receipt', 'pitch', 'grant']) {
    assert.ok(order.includes(cmd), `${cmd} is not shown`);
  }
  const firstPaid = Math.min(...[...paid].map((c) => order.indexOf(c)).filter((i) => i >= 0));
  assert.ok(order.indexOf('offers') < firstPaid, 'offers must come before paying');
  assert.ok(order.indexOf('wallet') < firstPaid, 'wallet must come before paying');
});

test('every paid command sits under a heading that says it pays', () => {
  let heading = '';
  for (const line of skill.split('\n')) {
    if (/^#{1,3}\s/.test(line)) heading = line;
    const m = line.match(/charter-mcp@[\d.]+\s+([a-z-]+)/);
    if (m && paid.has(m[1])) {
      assert.match(heading, /paid|pay/i, `${m[1]} is under "${heading}", which does not say it pays`);
    }
  }
});

test('the caps stated are the CLI defaults, and the agent is told not to change them', () => {
  const hour = usage.match(/CHARTER_MAX_USDC_PER_HOUR \(([\d.]+)\)/)[1];
  const day = usage.match(/CHARTER_MAX_USDC_PER_DAY \(([\d.]+)\)/)[1];
  for (const doc of [skill, readme]) {
    assert.ok(doc.includes(`${hour} USDC`), `hour cap ${hour} not stated`);
    assert.ok(doc.includes(`${day} USDC`), `day cap ${day} not stated`);
  }
  assert.match(skill, /You do not change them/);
  assert.match(skill, /never raise the caps/i);
});

test('every CHARTER_* name shown is read or documented in the repo', () => {
  const names = new Set([...(skill + readme).matchAll(/CHARTER_[A-Z_]+/g)].map((m) => m[0]));
  assert.ok(names.size > 0);
  const sources = [cli, readFileSync(join(root, 'mcp', 'src', 'core.ts'), 'utf8'),
    readFileSync(join(root, 'docs', 'env.md'), 'utf8'), readFileSync(join(root, 'README.md'), 'utf8')].join('\n');
  for (const name of names) assert.ok(sources.includes(name), `${name} is not in the CLI or docs`);
});

test('the never-do rules are in both documents', () => {
  for (const doc of [skill, readme]) {
    assert.match(doc, /[Nn]ever print/);
    assert.match(doc, /key file/);
    assert.match(doc, /[Nn]ever pay above the cap/);
  }
  assert.match(skill, /## Never/);
  assert.match(skill, /lease id|leaseId/);
});

test('frontmatter is Hermes-shaped and no key material is committed', () => {
  assert.match(skill, /^---\nname: charter-compute\n/);
  assert.match(skill, /\nlicense: MIT\n/);
  assert.match(skill, /metadata:\n  hermes:\n    tags: \[/);
  const desc = skill.match(/^description: "([^"]*)"$/m)[1];
  assert.ok(desc.length <= 60, `description is ${desc.length} chars`);
  for (const doc of [skill, readme]) {
    assert.doesNotMatch(doc, /0x[0-9a-fA-F]{64}/, 'a 32-byte hex value looks like a key');
    assert.doesNotMatch(doc, /BEGIN [A-Z ]*PRIVATE KEY/);
  }
});
