import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { driftReport, newestObserved, releaseStateDir } from './schema-drift.mjs';

const table = (columns, extra = {}) => ({ columns: columns.map(([name, type]) => ({ name, type })), primary_key: [columns[0][0]], indexes: [], ...extra });
const state = () => {
  const dir = mkdtempSync(join(tmpdir(), 'schema-drift-'));
  mkdirSync(join(dir, 'release-old'), { recursive: true });
  mkdirSync(join(dir, 'release-new'), { recursive: true });
  writeFileSync(join(dir, 'schema-accepted.json'), JSON.stringify({ tables: { orders: table([['id', 'Utf8'], ['amount_kopecks', 'Uint64']]) }, approvedAt: 'x' }));
  return dir;
};

test('the drift report names the exact table and column that moved', () => {
  const dir = state();
  const observed = { orders: table([['id', 'Utf8'], ['amount_kopecks', 'Uint64'], ['paid_at', 'Timestamp']]) };
  writeFileSync(join(dir, 'release-new', 'schema-observed.json'), JSON.stringify(observed));
  const report = driftReport(dir);
  assert.equal(report.lines.length, 1);
  assert.match(report.lines[0], /orders: column paid_at Timestamp added in the live schema/);
});

test('the drift report reads the newest observed snapshot only', () => {
  const dir = state();
  writeFileSync(join(dir, 'release-new', 'schema-observed.json'), JSON.stringify({ orders: table([['id', 'Utf8'], ['amount_kopecks', 'Uint64']]) }));
  writeFileSync(join(dir, 'release-old', 'schema-observed.json'), JSON.stringify({ orders: table([['id', 'Utf8'], ['amount_kopecks', 'Utf8']]) }));
  utimesSync(join(dir, 'release-old', 'schema-observed.json'), new Date(Date.now() + 60000), new Date(Date.now() + 60000));
  assert.equal(newestObserved(dir), join(dir, 'release-old', 'schema-observed.json'));
  const report = driftReport(dir);
  assert.equal(report.lines.length, 1);
  assert.match(report.lines[0], /amount_kopecks type Uint64 -> Utf8/);
});

test('an identical snapshot is reported as no drift', () => {
  const dir = state();
  writeFileSync(join(dir, 'release-new', 'schema-observed.json'), JSON.stringify({ orders: table([['id', 'Utf8'], ['amount_kopecks', 'Uint64']]) }));
  assert.match(driftReport(dir).lines[0], /identical/);
});

test('a changed table setting is reported instead of a bare drift message', () => {
  const dir = state();
  writeFileSync(join(dir, 'release-new', 'schema-observed.json'), JSON.stringify({ orders: table([['id', 'Utf8'], ['amount_kopecks', 'Uint64']], { ttl_settings: { column_name: 'id' } }) }));
  const report = driftReport(dir);
  assert.equal(report.lines.length, 1);
  assert.match(report.lines[0], /orders: table setting ttl_settings/);
});

test('a missing baseline is reported as missing, not as drift', () => {
  const dir = mkdtempSync(join(tmpdir(), 'schema-drift-empty-'));
  const report = driftReport(dir);
  assert.equal(report.acceptedPath, join(dir, 'schema-accepted.json'));
  assert.match(report.lines[0], /No accepted schema baseline/);
});

test('the state directory matches the release runner derivation for this target', () => {
  const dir = releaseStateDir({ HOME: '/home/op', APP_BASE_URL: 'https://pravdarula.ru', YC_BUCKET: 'pravdarula.ru' }, () => '');
  assert.match(dir, /^\/home\/op\/\.cache\/pravdarula-releases\/[a-f0-9]{16}$/);
  assert.equal(dir, releaseStateDir({ HOME: '/home/op' }, () => 'APP_BASE_URL=https://pravdarula.ru\nYC_BUCKET=pravdarula.ru\n'));
});
