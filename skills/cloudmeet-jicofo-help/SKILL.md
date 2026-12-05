---
name: cloudmeet-jicofo-help
description: Use when the user asks to release or deploy Jicofo through GitHub Actions, check Jicofo deployment settings, or perform the post-release deployment handoff. The release publishes the cloudmeet-jicofo tarball and the multi-platform ghcr.io/stevenzxs/cloudmeet-jicofo container image.
---

# Jicofo Release and Deployment Handoff

This skill triggers and monitors the CloudMeet Jicofo GitHub Actions release, which publishes the `cloudmeet-jicofo-<version>.tar.gz` Release asset and the multi-platform container image `ghcr.io/stevenzxs/cloudmeet-jicofo`, then hands the actual server deployment to the user. It must never connect to a server or run deployment commands.

## 1. Trigger and monitor release

Use GitHub Actions MCP tools only:

1. Verify `release-jicofo.yml` is available with `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jicofo" })` when workflow availability is not already known.
2. Trigger exactly once with `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jicofo", workflow_id: "release-jicofo.yml", ref: "main" })`.
3. Record the returned run ID and URL. Dispatch acceptance alone is not release success.
4. Monitor that exact run using `get_run` and/or `list_runs` until terminal. Do not automatically retry. If monitoring becomes unavailable, report the blocker and stop without claiming success.

## 2. Report and hand off

- **Success:** State that the CloudMeet Jicofo release completed; include run URL and release URL if available. Each release publishes two artifacts:
  - The `cloudmeet-jicofo-<version>.tar.gz` Release asset for systemd deployments. Deployment is optional and requires `JICOFO_HOST`, `JICOFO_SSH_USER`, `JICOFO_INSTALL_DIR`, and `JICOFO_ARCHIVE` to be configured in the user's environment, with `JICOFO_ARCHIVE` pointing to the downloaded tarball. Tell the user to run `deploy/deploy-jicofo.sh` and follow its confirmation prompt if they want to deploy.
  - The container image `ghcr.io/stevenzxs/cloudmeet-jicofo:<version>` (also tagged `v<version>`) for `linux/amd64` and `linux/arm64`. The release notes and workflow summary carry the immutable digest reference `ghcr.io/stevenzxs/cloudmeet-jicofo@sha256:...`; that digest reference is what Compose deployments set as `IMAGE_JICOFO` (see the central cloudmeet-deploy `deploy/compose.yaml` contract). Report the digest from the release notes when available.
  Stop after the handoff. Do not require deployment settings before release, run the deploy script, or use SSH.
- **Failure or cancellation:** Report the actual terminal conclusion and run URL. Do not state that a release is available or give the success handoff.
- **Monitoring blocked:** State that dispatch was accepted but the final result could not be verified; include run URL/ID and stop.

## Hard boundaries

- Deployment settings are not build/release prerequisites; never block a release because deployment settings are absent.
- Never dispatch duplicate runs automatically.
- Never call SSH tools, upload files to servers, execute deployment scripts, or otherwise deploy.
- Never report success based only on dispatch acceptance; wait for the workflow's completed conclusion.
