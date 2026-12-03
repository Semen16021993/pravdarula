#!/usr/bin/env node
// Read-only comparison of the two YDB schema snapshots the release tooling already keeps on this Mac.
// It never contacts Yandex Cloud, never runs DDL and never writes a file.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describeSchemaDrift } from '../yandex-api/schema-check.mjs';

// Same derivation the release runner uses, so this points at the very same state directory.
export function releaseStateDir(env = process.env, read = path => existsSync(path) ? readFileSync(path, 'utf8') : '') {
  const config = Object.fromEntries(read('.deploy-yandex.env').split('\n')
    .map(line => line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/))
    .filter(Boolean)
    .map(([, key, value]) => [key, value.trim().replace(/^["']|["']$/g, '')]));
  const base = env.APP_BASE_URL || config.APP_BASE_URL || 'https://pravdarula.ru';
  const bucket = env.YC_BUCKET || config.YC_BUCKET || 'pravdarula.ru';
  const target = createHash('sha256').update(`${base}/${bucket}`).digest('hex').slice(0, 16);
  return join(env.XDG_CACHE_HOME || join(env.HOME, '.cache'), 'pravdarula-releases', target);
}

// The newest release attempt holds the snapshot taken from the live database before the check stopped.
export function newestObserved(stateDir) {
  if (!existsSync(stateDir)) return null;
  const candidates = readdirSync(stateDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && entry.name.startsWith('release-'))
    .map(entry => join(stateDir, entry.name, 'schema-observed.json'))
    .filter(file => existsSync(file))
    .map(file => ({ file, mtime: statSync(file).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);
  return candidates[0]?.file ?? null;
}

export function driftReport(stateDir) {
  const acceptedPath = join(stateDir, 'schema-accepted.json');
  if (!existsSync(acceptedPath)) return { acceptedPath, observedPath: null, lines: ['No accepted schema baseline exists yet: the release had never adopted a live schema on this Mac.'] };
  const observedPath = newestObserved(stateDir);
  if (!observedPath) return { acceptedPath, observedPath, lines: ['No observed schema snapshot exists: the release stopped before it could read the live schema.'] };
  const accepted = JSON.parse(readFileSync(acceptedPath, 'utf8'));
  const observed = JSON.parse(readFileSync(observedPath, 'utf8'));
  const lines = describeSchemaDrift(observed, accepted.tables || {});
  if (!lines.length) lines.push('The two snapshots are identical; the check that stopped the release compared a different snapshot.');
  return { acceptedPath, observedPath, lines };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const stateDir = process.argv[2] || releaseStateDir();
  console.log(`Release state: ${stateDir}`);
  const report = driftReport(stateDir);
  console.log(`Accepted baseline: ${report.acceptedPath}`);
  console.log(`Observed snapshot: ${report.observedPath || 'missing'}`);
  console.log(`\nYDB schema differences (live vs accepted): ${report.lines.length}`);
  for (const line of report.lines) console.log(`  - ${line}`);
}
