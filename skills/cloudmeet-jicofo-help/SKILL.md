---
name: cloudmeet-jicofo-help
description: Use whenever the user asks to build, release, publish, deploy, upgrade, or check CloudMeet Jicofo, including post-release deployment, a configuration-only Jicofo repair, or restarting/recreating the Jicofo Compose service. Publishes the cloudmeet-jicofo tarball and multi-platform ghcr.io/stevenzxs/cloudmeet-jicofo image through GitHub Actions; after release, offer deployment and perform it only with explicit target-specific authorization via ssh-mcp-server.
---

# Jicofo Release, Deployment, and Configuration Repair

This skill can release Jicofo and, when explicitly authorized, deploy an image upgrade or a narrowly scoped Jicofo configuration repair. Releases and deployments are separate actions: a release request alone never authorizes a server change. Use `ssh-mcp-server` for all SSH operations; never use a local SSH client or another profile.

## 1. Trigger and monitor release

Use GitHub Actions MCP tools only:

1. Verify `release-jicofo.yml` is available with `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jicofo" })` when workflow availability is not already known.
2. Trigger exactly once with `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jicofo", workflow_id: "release-jicofo.yml", ref: "main" })`.
3. Record the returned run ID and URL. Dispatch acceptance alone is not release success.
4. Monitor that exact run using `get_run` and/or `list_runs` until terminal. Do not automatically retry. If monitoring becomes unavailable, report the blocker and stop without claiming success.

## 2. Report release and offer deployment

- **Success:** State that the CloudMeet Jicofo release completed; include run URL and release URL if available. Each release publishes two artifacts:
  - The `cloudmeet-jicofo-<version>.tar.gz` Release asset for systemd deployments.
  - The container image `ghcr.io/stevenzxs/cloudmeet-jicofo:<version>` (also tagged `v<version>`) for `linux/amd64` and `linux/arm64`. The release notes and workflow summary carry the immutable digest reference `ghcr.io/stevenzxs/cloudmeet-jicofo@sha256:...`; that digest reference is what Compose deployments set as `IMAGE_JICOFO` (see the central cloudmeet-deploy `deploy/compose.yaml` contract). Report the digest from the release notes when available.
  - Ask whether the user wants to deploy the published image, and identify the required target details if not already known. Do not require deployment settings before releasing.
- **Failure or cancellation:** Report the actual terminal conclusion and run URL. Do not state that a release is available or give the success handoff.
- **Monitoring blocked:** State that dispatch was accepted but the final result could not be verified; include run URL/ID and stop.

## Hard boundaries

- Deployment settings are not build/release prerequisites; never block a release because deployment settings are absent.
- Never dispatch duplicate runs automatically.
- Never deploy merely because a release was requested or completed. Require an explicit confirmation naming the target profile/host and action (upgrade or configuration repair); if any target detail or impact is unclear, ask before mutation.
- Never alter unrelated services, persistent data, secrets, firewall rules, or instance-wide settings. Do not run full-stack Compose operations for a Jicofo-only change.
- Before the first remote command on a host in a task, call `ssh_monitor` with `action: "test"` on the explicitly named profile. Stop if the result is not `ready`; do not switch profiles.
- Use `ssh-mcp-server` for all remote inspection and changes. Never reveal passwords, private keys, JWTs, API tokens, or secret environment values. Do not print `.env` or rendered Compose secrets.
- Never report success based only on dispatch acceptance; wait for the workflow's completed conclusion.

## 3. Deploy a published Jicofo image upgrade

Proceed only after a successful release and explicit deployment confirmation for the named target. Use the immutable image digest verified from the release evidence.

1. Run the named SSH profile's connection test as described above.
2. Read-only preflight the target: confirm host identity, absolute instance directory, Compose project/config path, Jicofo container and Compose service name, current image digest, architecture, and that this is an existing CloudMeet instance. If the path, project, service, or upgrade/rollback procedure is ambiguous, stop and ask. Do not assume paths or service names.
3. Inspect the current Compose source and relevant overrides without exposing secrets. Establish the smallest supported change to the Jicofo image reference and a rollback value. Preserve local changes and all unrelated configuration.
4. Before mutation, summarize the exact target, old and new immutable image references, command scope, expected Jicofo interruption, and rollback method. Obtain explicit confirmation if that exact plan was not already confirmed. A generic prior release approval is not deployment approval.
5. Update only the approved Jicofo image reference and recreate only the Jicofo Compose service using the established project/config path. Never run `docker compose down`, full-stack `up`, pruning, or volume/data operations.
6. Verify the resulting container image, running/health state, restart count, and recent Jicofo logs. Report each check and any failure; do not claim end-to-end meeting/transcription success without a separate authorized test.

For systemd releases, use the repository's documented `deploy/deploy-jicofo.sh` path only when its prerequisites and target are established. Inspect the script first, follow its confirmation prompt, and do not bypass its safety checks. Never substitute an unverified artifact or deploy a mutable tag when a verified digest is available.

## 4. Apply a configuration-only Jicofo repair

This path is for a narrow change to the Jicofo deployment configuration, such as setting `JICOFO_TRUSTED_DOMAINS` so the running Jicofo recognizes Jigasi's trusted XMPP domain. It does not require building or releasing a new Jicofo image unless evidence shows an image change is necessary.

1. Confirm the exact diagnosis from read-only runtime evidence and identify the canonical deployment source and target instance. Do not edit a generated runtime file if the canonical Compose/template source is available.
2. Run the named SSH profile's connection test before remote access. Inspect the existing instance, Compose service, source file, overrides, and existing backup/rollback approach. Preserve unrelated user changes.
3. Propose the exact minimal configuration diff, affected service, interruption, and rollback. Require explicit confirmation for this configuration change and the service recreate/restart unless the user's current message explicitly approves that exact target and action.
4. Apply only the approved Jicofo configuration change and recreate/restart only Jicofo. Do not touch credentials or unrelated services.
5. Verify the effective generated/runtime configuration (show non-secret settings only), container health, startup logs, and—if an authorized test meeting is available—whether Jicofo recognizes Jigasi as a transcriber. Clearly distinguish configuration success from a verified transcription result.

## 5. Deployment reporting

For any deployment, report the SSH profile/host, instance path, Compose project/service, release digest or exact configuration change, whether Jicofo was recreated or restarted, health/log checks, interruption, and rollback status. State explicitly what was not tested. Never claim transcription works solely because the service is healthy or the trusted-domain value appears in the generated config.
