const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const workflowPath = path.join(__dirname, '..', '.github', 'workflows', 'release-jicofo.yml');
const dockerfilePath = path.join(__dirname, '..', 'docker', 'Dockerfile');
const rootfsPath = path.join(__dirname, '..', 'docker', 'rootfs');

async function readWorkflow() {
  return fs.readFile(workflowPath, 'utf8');
}

test('manual release allocates and commits version before Maven build and publishes CloudMeet tarball', async () => {
  const workflow = await readWorkflow();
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
  assert.match(workflow, /publish-release:\n\s+needs: \[allocate, build-archive, publish-image\]/);
});

test('release publishes multi-platform CloudMeet Jicofo image with immutable digest in summary and release notes', async () => {
  const workflow = await readWorkflow();
  const jobs = workflow.slice(workflow.indexOf('\njobs:'));
  assert.ok(jobs.indexOf('\n  build-archive:') < jobs.indexOf('\n  publish-image:'));
  assert.ok(jobs.indexOf('\n  publish-image:') < jobs.indexOf('\n  publish-release:'));
  assert.match(workflow, /publish-image:\n\s+needs: allocate/);
  assert.match(workflow, /permissions:\n\s+contents: read\n\s+packages: write/);
  // The image name is fixed by the central cloudmeet-deploy IMAGE_JICOFO contract
  // and must not be derived from the GitHub repository name (stevenzxs/jicofo).
  assert.match(workflow, /image=ghcr\.io\/stevenzxs\/cloudmeet-jicofo/);
  assert.match(workflow, /images: ghcr\.io\/stevenzxs\/cloudmeet-jicofo/);
  assert.doesNotMatch(workflow, /ghcr\.io\/\$\{\{\s*github\.repository/);
  assert.doesNotMatch(workflow, /GITHUB_REPOSITORY,,\}/);
  assert.match(workflow, /type=raw,value=\$\{\{ needs\.allocate\.outputs\.version \}\}/);
  assert.match(workflow, /type=raw,value=v\$\{\{ needs\.allocate\.outputs\.version \}\}/);
  assert.match(workflow, /docker\/setup-qemu-action@v3/);
  assert.match(workflow, /docker\/setup-buildx-action@v3/);
  assert.match(workflow, /docker\/login-action@v3/);
  assert.match(workflow, /registry: ghcr\.io/);
  assert.match(workflow, /docker\/build-push-action@v6/);
  assert.match(workflow, /context: \./);
  assert.match(workflow, /file: \.\/docker\/Dockerfile/);
  assert.match(workflow, /platforms: linux\/amd64,linux\/arm64/);
  assert.match(workflow, /push: true/);
  assert.match(workflow, /JICOFO_VERSION=\$\{\{ needs\.allocate\.outputs\.version \}\}/);
  assert.match(workflow, /digest: \$\{\{ steps\.build-push\.outputs\.digest \}\}/);
  assert.match(workflow, /image: \$\{\{ steps\.image-name\.outputs\.image \}\}/);
  assert.match(workflow, /\$\{IMAGE\}@\$\{DIGEST\}/);
  assert.match(workflow, /IMAGE_JICOFO=\$\{IMAGE\}@\$\{DIGEST\}/);
  assert.match(workflow, /GITHUB_STEP_SUMMARY/);
  assert.match(workflow, /IMAGE: \$\{\{ needs\.publish-image\.outputs\.image \}\}/);
  assert.match(workflow, /IMAGE_DIGEST: \$\{\{ needs\.publish-image\.outputs\.digest \}\}/);
  assert.match(workflow, /\$\{IMAGE\}@\$\{IMAGE_DIGEST\}/);
});

test('Dockerfile reuses the pinned jitsi base-java runtime layout and installs the Maven archive', async () => {
  const dockerfile = await fs.readFile(dockerfilePath, 'utf8');
  assert.match(dockerfile, /ARG JITSI_REPO=ghcr\.io\/jitsi/);
  assert.match(dockerfile, /ARG BASE_TAG=stable-11248/);
  assert.match(dockerfile, /FROM \$\{JITSI_REPO\}\/base-java:\$\{BASE_TAG\}/);
  assert.match(dockerfile, /--platform=\$BUILDPLATFORM/);
  assert.match(dockerfile, /maven:3\.9-eclipse-temurin-17/);
  assert.match(dockerfile, /mvn --batch-mode -DskipTests install/);
  assert.match(dockerfile, /jicofo\/target\/jicofo-1\.1-SNAPSHOT-archive\.zip/);
  assert.match(dockerfile, /\/usr\/share\/jicofo/);
  assert.match(dockerfile, /COPY docker\/rootfs\/ \//);
  assert.match(dockerfile, /ARG JICOFO_VERSION=dev/);
  assert.match(dockerfile, /ENV SENTRY_RELEASE=\$\{JICOFO_VERSION\}/);
  assert.match(dockerfile, /VOLUME \[?"?\/?config"?/);
  assert.match(dockerfile, /USER s6/);
});

test('rootfs matches the docker-jitsi-meet jicofo lifecycle contract with LF line endings', async () => {
  const expected = [
    'defaults/jicofo.conf',
    'defaults/logging.properties',
    'etc/s6-overlay/scripts/config',
    'etc/s6-overlay/scripts/jicofo',
    'etc/s6-overlay/s6-rc.d/10-config/type',
    'etc/s6-overlay/s6-rc.d/10-config/up',
    'etc/s6-overlay/s6-rc.d/10-config/dependencies.d/base',
    'etc/s6-overlay/s6-rc.d/jicofo/type',
    'etc/s6-overlay/s6-rc.d/jicofo/run',
    'etc/s6-overlay/s6-rc.d/jicofo/dependencies.d/10-config',
    'etc/s6-overlay/s6-rc.d/user/contents.d/10-config',
    'etc/s6-overlay/s6-rc.d/user/contents.d/jicofo',
    'usr/local/bin/healthcheck.sh',
  ];
  for (const relative of expected) {
    const filePath = path.join(rootfsPath, ...relative.split('/'));
    const content = await fs.readFile(filePath, 'utf8');
    assert.ok(!content.includes('\r'), `${relative} must use LF line endings`);
  }
  const configScript = await fs.readFile(path.join(rootfsPath, 'etc', 's6-overlay', 'scripts', 'config'), 'utf8');
  assert.match(configScript, /JICOFO_AUTH_PASSWORD/);
  assert.match(configScript, /tpl \/defaults\/jicofo\.conf > \/run\/jicofo\/config\/jicofo\.conf/);
  assert.match(configScript, /cp -r \/config\/\. \/run\/jicofo\/config/);
  const runScript = await fs.readFile(path.join(rootfsPath, 'etc', 's6-overlay', 'scripts', 'jicofo'), 'utf8');
  assert.match(runScript, /DAEMON=\/usr\/share\/jicofo\/jicofo\.sh/);
  assert.match(runScript, /-Dconfig\.file=\/run\/jicofo\/config\/jicofo\.conf/);
  const template = await fs.readFile(path.join(rootfsPath, 'defaults', 'jicofo.conf'), 'utf8');
  assert.match(template, /\$XMPP_SERVER/);
  assert.match(template, /\$XMPP_INTERNAL_MUC_DOMAIN/);
  assert.match(template, /\$JVB_BREWERY_MUC/);
  assert.match(template, /\.Env\.JICOFO_AUTH_PASSWORD/);
  assert.match(template, /include "custom-jicofo\.conf"/);
});
