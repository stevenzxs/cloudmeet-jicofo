const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'release-jicofo.yml');

test('manual release allocates and commits version before Maven build and publishes CloudMeet tarball', async () => {
  const workflow = await fs.readFile(workflowPath, 'utf8');
  const jobs = workflow.slice(workflow.indexOf('\njobs:'));
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /if: github\.ref == 'refs\/heads\/main'/);
  assert.match(workflow, /version-ledger\.cjs/);
  assert.match(workflow, /git push origin HEAD:main/);
  assert.match(workflow, /mvn --batch-mode install/);
  assert.match(workflow, /jicofo\/target\/jicofo-1\.1-SNAPSHOT-archive\.zip/);
  assert.match(workflow, /unzip -q jicofo\/target\/jicofo-1\.1-SNAPSHOT-archive\.zip/);
  assert.match(workflow, /tar -czf .*cloudmeet-jicofo-\$VERSION\.tar\.gz/);
  assert.match(workflow, /cloudmeet-jicofo-\$VERSION\.tar\.gz/);
  assert.match(workflow, /tar -czf/);
  assert.match(workflow, /gh release create/);
  assert.match(workflow, /cloudmeet-jicofo-\$VERSION\.tar\.gz/);
  assert.match(workflow, /permissions:\s*\n\s+contents: write/);
  assert.match(workflow, /concurrency:\n\s+group: jicofo-release\n\s+cancel-in-progress: false/);
  const skill = await fs.readFile(path.join(__dirname, '..', 'skills', 'cloudmeet-jicofo-help', 'SKILL.md'), 'utf8');
  assert.match(skill, /Deployment settings are not build\/release prerequisites/);
  assert.match(skill, /if they want to deploy/);
  assert.match(skill, /owner: "stevenzxs", repo: "jicofo"/);
  assert.doesNotMatch(skill, /owner: "jitsi", repo: "jicofo"/);
  assert.doesNotMatch(workflow, /\b(?:ssh|scp|deploy-jicofo\.sh)\b/i);
  assert.ok(jobs.indexOf('id: allocate-version') < jobs.indexOf('id: commit-ledger'));
  assert.ok(jobs.indexOf('\n  allocate:') < jobs.indexOf('\n  build-archive:'));
  assert.ok(jobs.indexOf('\n  build-archive:') < jobs.indexOf('\n  publish-release:'));
  assert.match(workflow, /build-archive:\n\s+needs: allocate/);
  assert.match(workflow, /publish-release:\n\s+needs: \[allocate, build-archive\]/);
});
