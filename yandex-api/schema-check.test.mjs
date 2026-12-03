import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalSchema, assertBaselineContract, assertAcceptedSchema, isMissingYdbTableError } from './schema-check.mjs';
const raw = { columns: [{ name: 'email', type: { typeId: 'UTF8' } }, { name: 'created_at', type: { typeId: 'TIMESTAMP' } }], primaryKey: ['email'], indexes: [{ name: 'created', indexColumns: ['created_at'], type: 'GLOBAL_SYNC' }] };
const schema = canonicalSchema(raw);
const baseline = { tables: { users: ['email', 'created_at'] }, primaryKeys: { users: ['email'] }, typeConstraints: { users: { email: 'Utf8', created_at: 'Timestamp' } } };
test('types and keys are verified, not just column names', () => {
  assertBaselineContract({ users: schema }, baseline);
  const wrong = structuredClone(schema); wrong.columns.find(c => c.name === 'email').type = 'Uint32';
  assert.throws(() => assertBaselineContract({ users: wrong }, baseline), /type mismatch/);
  wrong.primary_key = ['created_at']; assert.throws(() => assertBaselineContract({ users: wrong }, baseline), /primary key/);
});
test('index definition changes block schema adoption/release', () => {
  const changed = structuredClone(schema); changed.indexes[0].index_columns = ['email'];
  assert.throws(() => assertAcceptedSchema({ users: changed }, { users: schema }), /schema drift/);
});
test('nullable type drift is not silently accepted', () => {
  const changed = canonicalSchema({ ...raw, columns: [{ name: 'email', type: { optionalType: { item: { typeId: 'UTF8' } } } }, raw.columns[1]] });
  assert.equal(changed.columns.find(c => c.name === 'email').type, 'Utf8?');
  assert.throws(() => assertBaselineContract({ users: changed }, baseline), /type mismatch/);
});
test('unexpected table settings remain part of drift comparison', () => assert.throws(() => assertAcceptedSchema({ users: { ...schema, ttl_settings: { column_name: 'created_at' } } }, { users: schema }), /drift/));

test('YDB proto-json-base64 type_id fields are accepted directly', () => {
  const described = canonicalSchema({ columns: [{ name: 'email', type: { type_id: 'UTF8' } }], primary_key: ['email'] });
  assert.equal(described.columns[0].type, 'Utf8');
});

test('nested YDB issue details identify a missing migration journal table', () => {
  const missing = { message: 'SCHEME_ERROR, Issues: ERROR(1030): Type annotation', issues: [{ issues: [{ message: "Cannot find table 'db.deployment_migrations' because it does not exist or you do not have access permissions." }] }] };
  assert.equal(isMissingYdbTableError(missing), true);
  assert.equal(isMissingYdbTableError({ message: 'Unavailable', issues: [{ message: 'network timeout' }] }), false);
});

test('index storage size growth is not schema drift, index columns still are', () => {
  const idx = extra => ({ ...schema, indexes: [{ name: 'by_user', index_columns: ['user_id'], ...extra }] });
  assert.doesNotThrow(() => assertAcceptedSchema({ users: idx({ size_bytes: '774' }) }, { users: idx({ size_bytes: '282' }) }));
  assert.throws(() => assertAcceptedSchema({ users: idx({ index_columns: ['email'] }) }, { users: idx({}) }), /drift/);
});
