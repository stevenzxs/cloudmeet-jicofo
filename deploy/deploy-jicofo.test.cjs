const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const scriptPath = path.join(__dirname, 'deploy-jicofo.sh');

test('deployment script validates all settings, archive and local tools before SSH mutation', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  const requireSettings = script.indexOf('JICOFO_HOST');
  const archiveCheck = script.toLowerCase().indexOf('archive file not found');
  const commandCheck = script.toLowerCase().indexOf('required command not found');
  const remoteMutation = script.indexOf('scp --');
  assert.notEqual(requireSettings, -1);
  assert.notEqual(archiveCheck, -1);
  assert.notEqual(commandCheck, -1);
  assert.ok(requireSettings < remoteMutation);
  assert.ok(archiveCheck < remoteMutation);
  assert.ok(commandCheck < remoteMutation);
});


test('deployment script extracts the published CloudMeet tar.gz asset', async () => {
  const script = await fs.readFile(scriptPath, 'utf8');
  assert.match(script, /\.tar\.gz/);
  assert.match(script, /tar -xzf/);
  assert.doesNotMatch(script, /unzip -oq/);
});
