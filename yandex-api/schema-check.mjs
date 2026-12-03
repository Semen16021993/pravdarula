import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { normalize, equal, stable } from '../scripts/release-safety.mjs';
import { digest } from './migration-engine.mjs';

function typeName(type) {
  if (typeof type === 'string') return type;
  if (type?.type_id) return { UTF8: 'Utf8', TIMESTAMP: 'Timestamp', UINT32: 'Uint32', JSON_DOCUMENT: 'JsonDocument', JSON: 'Json', INT64: 'Int64', UINT64: 'Uint64' }[type.type_id] || String(type.type_id);
  if (type?.optional_type?.item) return typeName(type.optional_type.item) + '?';
  throw Error('Unrecognized YDB column type; inspect DescribeTable response before adopting schema');
}
export function canonicalSchema(raw) {
  const s = normalize(raw);
  if (!Array.isArray(s.columns) || !s.columns.length || !Array.isArray(s.primary_key) || !s.primary_key.length) throw Error('DescribeTable columns/primary_key missing');
  if (!Array.isArray(s.indexes || [])) throw Error('Unrecognized indexes representation');
  const ignored = ['self', 'table_stats', 'partition_stats', 'shard_key_bounds'];
  // Keep ALL nonvolatile table settings, including indexes, TTL/storage/partition settings.
  const schema = Object.fromEntries(Object.entries(s).filter(([key]) => !ignored.includes(key)));
  schema.columns = s.columns.map(c => ({ ...c, type: typeName(c.type) })).sort((a, b) => a.name.localeCompare(b.name));
  schema.indexes = (s.indexes || []).map(index => {
    if (!index.name) throw Error('Index name missing');
    return stripIndexVolatile(index);
  }).sort((a, b) => a.name.localeCompare(b.name));
  return stable(schema);
}
export function assertBaselineContract(schema, baseline) {
  for (const [table, names] of Object.entries(baseline.tables)) {
    const s = schema[table];
    if (!s) throw Error(`Missing baseline table: ${table}`);
    for (const name of names) if (!s.columns.some(c => c.name === name)) throw Error(`Missing baseline column: ${table}.${name}`);
    if (!equal(s.primary_key, baseline.primaryKeys[table])) throw Error(`YDB primary key mismatch: ${table}`);
    for (const [name, type] of Object.entries(baseline.typeConstraints?.[table] || {})) if (s.columns.find(c => c.name === name)?.type !== type) throw Error(`YDB type mismatch: ${table}.${name}, expected ${type}`);
  }
}
// YDB reports index storage size; it grows with every order and says nothing about structure.
const INDEX_VOLATILE = ['size_bytes'];
function stripIndexVolatile(index) {
  return Object.fromEntries(Object.entries(index || {}).filter(([key]) => !INDEX_VOLATILE.includes(key)));
}
export function withoutVolatile(tables) {
  return Object.fromEntries(Object.entries(tables || {}).map(([name, t]) => [name, t && Array.isArray(t.indexes) ? { ...t, indexes: t.indexes.map(stripIndexVolatile) } : t]));
}
export function assertAcceptedSchema(actual, accepted) {
  actual = withoutVolatile(actual); accepted = withoutVolatile(accepted);
  if (equal(actual, accepted)) return;
  const lines = describeSchemaDrift(actual, accepted);
  const shown = lines.slice(0, 12).map(line => `\n  - ${line}`).join('');
  const rest = lines.length > 12 ? `\n  - ...and ${lines.length - 12} more` : '';
  throw Error(`YDB schema drift: columns/types/PK/indexes/table options changed; inspect read-only snapshot before release${shown}${rest}`);
}
// A migration declares structure (column names/types, primary key, index names); YDB fills in
// storage/partition defaults we cannot know in advance, which are then recorded as the accepted schema.
export function assertMigrationPostcondition(actual, expected) {
  for (const [table, want] of Object.entries(expected)) {
    const got = actual[table];
    if (!got) throw Error(`Migration postcondition: table ${table} missing`);
    const cols = (list) => stable(list.map(c => ({ name: c.name, type: c.type })).sort((a, b) => a.name.localeCompare(b.name)));
    if (!equal(cols(got.columns), cols(want.columns))) throw Error(`Migration postcondition: ${table} columns differ`);
    if (!equal(got.primary_key, want.primary_key)) throw Error(`Migration postcondition: ${table} primary key differs`);
    const names = (list) => (list || []).map(i => i.name).sort();
    if (!equal(names(got.indexes), names(want.indexes))) throw Error(`Migration postcondition: ${table} indexes differ`);
  }
}
// Concrete, human-readable difference between the live schema and the accepted baseline.
// The bare "drift" message gave the operator nothing to act on; this names every table and setting that moved.
// Exact differing leaves, so long index definitions are not hidden by truncation.
export function leafDiff(a, b, path = '') {
  if (equal(a, b)) return [];
  const obj = v => v && typeof v === 'object';
  if (!obj(a) || !obj(b) || Array.isArray(a) !== Array.isArray(b)) return [[path, a, b]];
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return keys.flatMap(k => leafDiff(a[k], b[k], path ? `${path}.${k}` : k));
}
export function describeSchemaDrift(actual, accepted) {
  actual = withoutVolatile(actual); accepted = withoutVolatile(accepted);
  const lines = [];
  const short = value => {
    const text = JSON.stringify(value);
    if (text === undefined) return 'absent';
    return text.length > 200 ? text.slice(0, 200) + '…' : text;
  };
  const tables = [...new Set([...Object.keys(actual || {}), ...Object.keys(accepted || {})])].sort();
  for (const table of tables) {
    const live = actual?.[table], base = accepted?.[table];
    if (!live || !base) { lines.push(`${table}: ${live ? 'present in the accepted baseline but absent in the live schema' : 'present in the live schema but absent from the accepted baseline'}`); continue; }
    const liveColumns = new Map((live.columns || []).map(c => [c.name, c.type]));
    const baseColumns = new Map((base.columns || []).map(c => [c.name, c.type]));
    for (const [name, type] of liveColumns) if (!baseColumns.has(name)) lines.push(`${table}: column ${name} ${type} added in the live schema`);
    for (const [name, type] of baseColumns) if (!liveColumns.has(name)) lines.push(`${table}: column ${name} ${type} removed from the live schema`);
    for (const [name, type] of liveColumns) if (baseColumns.has(name) && baseColumns.get(name) !== type) lines.push(`${table}: column ${name} type ${baseColumns.get(name)} -> ${type}`);
    if (!equal(live.primary_key, base.primary_key)) lines.push(`${table}: primary key ${short(base.primary_key)} -> ${short(live.primary_key)}`);
    const liveIndexes = new Map((live.indexes || []).map(i => [i.name, i]));
    const baseIndexes = new Map((base.indexes || []).map(i => [i.name, i]));
    for (const [name, index] of liveIndexes) {
      if (!baseIndexes.has(name)) lines.push(`${table}: index ${name} ${short(index)} added in the live schema`);
      else if (!equal(index, baseIndexes.get(name))) for (const [path, a, b] of leafDiff(baseIndexes.get(name), index)) lines.push(`${table}: index ${name} ${path || '(root)'} ${short(a)} -> ${short(b)}`);
    }
    for (const [name, index] of baseIndexes) if (!liveIndexes.has(name)) lines.push(`${table}: index ${name} ${short(index)} removed from the live schema`);
    for (const key of [...new Set([...Object.keys(live), ...Object.keys(base)])].sort()) {
      if (['columns', 'primary_key', 'indexes'].includes(key)) continue;
      if (!equal(live[key], base[key])) for (const [path, a, b] of leafDiff(base[key], live[key], key)) lines.push(`${table}: table setting ${path} ${short(a)} -> ${short(b)}`);
    }
  }
  return lines;
}
export function isMissingYdbTableError(error) {
  // YDB nests the useful 'table does not exist' diagnostic inside issues; String(error) alone loses it.
  const detail = [String(error?.message || error), JSON.stringify(error?.issues || [])].join(' ');
  return /path.*(not exist|does not exist)|table.*(not found|not exist|does not exist)/i.test(detail);
}
export function readLiveSchema(connection, tables) {
  const url = new URL(connection);
  const database = url.searchParams.get('database');
  if (!database || !['grpc:', 'grpcs:'].includes(url.protocol)) throw Error('Invalid YDB connection endpoint/database');
  const result = {};
  for (const table of tables) {
    if (!/^[a-z_][a-z0-9_]*$/.test(table)) throw Error('Unsafe schema identifier');
    const args = ['--endpoint', `${url.protocol}//${url.host}`, '--database', database, '--token-file', process.env.YDB_TOKEN_FILE, 'scheme', 'describe', table, '--format', 'proto-json-base64'];
    // Token in a restricted local FILE, never a CLI argument or log.
    if (!process.env.YDB_TOKEN_FILE) throw Error('YDB_TOKEN_FILE required (0600 IAM token file); inspect local ydb CLI auth support');
    if ((statSync(process.env.YDB_TOKEN_FILE).mode & 0o077) !== 0) throw Error('IAM token file permissions must exclude group/other access');
    result[table] = canonicalSchema(JSON.parse(execFileSync('ydb', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 120000, env: { ...process.env, GRPC_DNS_RESOLVER: process.env.GRPC_DNS_RESOLVER || 'native' } })));
  }
  return stable(result);
}
export function inspectSchema(connection, baseline, state, directory) {
  const acceptedPath = state + '/schema-accepted.json';
  const accepted = existsSync(acceptedPath) ? JSON.parse(readFileSync(acceptedPath, 'utf8')) : null;
  const tables = [...new Set([...Object.keys(baseline.tables), ...Object.keys(accepted?.tables || {})])];
  const actual = readLiveSchema(connection, tables);
  assertBaselineContract(actual, baseline);
  writeFileSync(directory + '/schema-observed.json', JSON.stringify(actual, null, 2));
  if (accepted) assertAcceptedSchema(actual, accepted.tables);
  return { actual, hash: digest(JSON.stringify(actual)), needsApproval: !accepted };
}
