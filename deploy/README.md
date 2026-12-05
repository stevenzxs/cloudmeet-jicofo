# CloudMeet Jicofo release and deployment

`release-jicofo.yml` (manual dispatch on `main`) allocates the next version from
`deploy/version-ledger.json` and publishes two artifacts from the same commit:

1. **`cloudmeet-jicofo-<version>.tar.gz`** — GitHub Release asset with the Maven
   archive contents, for systemd/host deployments.
2. **`ghcr.io/stevenzxs/cloudmeet-jicofo`** — multi-platform image
   (`linux/amd64`, `linux/arm64`) tagged `<version>` and `v<version>`. The
   release notes and workflow summary record the immutable digest
   `ghcr.io/stevenzxs/cloudmeet-jicofo@sha256:...`.

## Container image (Compose)

The image reuses the docker-jitsi-meet jicofo runtime layout on the pinned
`ghcr.io/jitsi/base-java` lifecycle (s6-overlay, `tpl`-rendered configuration):

- CloudMeet Jicofo build installed at `/usr/share/jicofo` (same contents as the
  Release tarball).
- `/config` volume; files there are copied into `/run/jicofo/config` at
  container start, and `custom-jicofo.conf` placed in `/config` is included by
  the rendered `jicofo.conf`.
- Configuration via environment: `XMPP_SERVER`, `XMPP_DOMAIN`,
  `XMPP_AUTH_DOMAIN`, `XMPP_INTERNAL_MUC_DOMAIN`, `JICOFO_AUTH_PASSWORD`,
  `JVB_BREWERY_MUC`, and the other variables supported by the upstream template
  (`docker/rootfs/defaults/jicofo.conf`).
- Runs as the unprivileged `s6` user; `usr/local/bin/healthcheck.sh` probes the
  REST health endpoint when `JICOFO_ENABLE_REST=1`.

Set the digest reference as `IMAGE_JICOFO` in the central cloudmeet-deploy
compose environment (`deploy/compose.yaml` / `.env`):

```
IMAGE_JICOFO=ghcr.io/stevenzxs/cloudmeet-jicofo@sha256:<digest from release notes>
```

## Tarball (systemd)

`deploy-jicofo.sh` installs the tarball on a host over SSH and restarts the
systemd service. It requires `JICOFO_HOST`, `JICOFO_SSH_USER`,
`JICOFO_INSTALL_DIR`, and `JICOFO_ARCHIVE` (path to the downloaded tarball),
prompts for confirmation, and never runs from CI. See the script header for
validation details.

## Tests

```
node --test deploy/version-ledger.test.cjs deploy/workflow.test.cjs deploy/deploy-jicofo.test.cjs
```
