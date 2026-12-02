const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

const { allocate, nextVersion, parseVersion } = require('./version-ledger.cjs');

test('nextVersion increments patch then carries into minor and major', () => {
  assert.equal(nextVersion('1.2.3'), '1.2.4');
  assert.equal(nextVersion('1.2.9007199254740991'), '1.3.0');
  assert.equal(nextVersion('1.9007199254740991.9007199254740991'), '2.0.0');
});

test('parseVersion rejects malformed and unsafe values', () => {
  for (const version of ['01.2.3', '1.2', '1.2.3-SNAPSHOT', '-1.0.0', '1.2.9007199254740992']) {
    assert.throws(() => parseVersion(version), RangeError);
  }
});

test('nextVersion rejects exhausted version range', () => {
  assert.throws(() => nextVersion('9007199254740991.9007199254740991.9007199254740991'), RangeError);
});

test('allocate records run metadata and persists the increment', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jicofo-version-'));
  const ledgerPath = path.join(dir, 'ledger.json');
  const now = '2026-12-03T12:00:00.000Z';
  await fs.writeFile(ledgerPath, JSON.stringify({ schemaVersion: 1, lastVersion: '0.0.0', lastAllocation: null }));

  const result = await allocate({ ledgerPath, runId: 'test-run', now });

  assert.equal(result.version, '0.0.1');
  assert.deepEqual(JSON.parse(await fs.readFile(ledgerPath, 'utf8')), {
    schemaVersion: 1,
    lastVersion: '0.0.1',
    lastAllocation: { runId: 'test-run', allocatedAt: now },
  });
  await fs.rm(dir, { recursive: true });
});

test('allocate rejects unsupported schema without altering ledger', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jicofo-version-'));
  const ledgerPath = path.join(dir, 'ledger.json');
  const source = JSON.stringify({ schemaVersion: 2, lastVersion: '0.0.0' });
  await fs.writeFile(ledgerPath, source);

  await assert.rejects(allocate({ ledgerPath, runId: 'test-run', now: '2026-12-03T12:00:00.000Z' }));
  assert.equal(await fs.readFile(ledgerPath, 'utf8'), source);
  await fs.rm(dir, { recursive: true });
});

test('allocate rejects malformed JSON without changing ledger', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'jicofo-version-'));
  const ledgerPath = path.join(dir, 'ledger.json');
  const source = '{malformed';
  await fs.writeFile(ledgerPath, source);

  await assert.rejects(allocate({ ledgerPath, runId: 'test-run', now: '2026-12-03T12:00:00.000Z' }));
  assert.equal(await fs.readFile(ledgerPath, 'utf8'), source);
  await fs.rm(dir, { recursive: true });
});
