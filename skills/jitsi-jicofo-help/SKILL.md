---
name: jitsi-jicofo-help
description: Use when the user asks to release or deploy Jicofo through GitHub Actions, check Jicofo deployment settings, or perform the post-release deployment handoff.
---

# Jicofo Release and Deployment Handoff

This skill checks deployment inputs, triggers and monitors the Jicofo GitHub Actions release, then hands the actual server deployment to the user. It must never connect to a server or run deployment commands.

## 1. Check `deployment.env`

1. Read the repository's `deployment.env` without editing it.
2. Required settings are `JICOFO_HOST`, `JICOFO_SSH_USER`, `JICOFO_INSTALL_DIR`, and `JICOFO_ARCHIVE`. Ignore blank lines and comments; a required setting is incomplete if it is absent, lacks `=`, or has an empty value after trimming whitespace.
3. If the file is missing or any required setting is incomplete, report the file and exact setting names that need attention, then stop. Do not trigger a workflow.
4. When reporting settings, mask values for names containing `TOKEN`, `PASSWORD`, `SECRET`, `KEY`, or `CREDENTIAL` (case-insensitive). Never expose secret values in commentary or summaries. Do not edit the file or ask the user for values.

## 2. Trigger and monitor release

Use GitHub Actions MCP tools only:

1. Verify `release-jicofo.yml` is available with `tools["github-actions"].list_workflows({ owner: "stevenzxs", repo: "jicofo" })` when workflow availability is not already known.
2. Trigger exactly once with `tools["github-actions"].trigger_workflow({ owner: "stevenzxs", repo: "jicofo", workflow_id: "release-jicofo.yml", ref: "main" })`.
3. Record the returned run ID and URL. Dispatch acceptance alone is not release success.
4. Monitor that exact run using `get_run` and/or `list_runs` until terminal. Do not automatically retry. If monitoring becomes unavailable, report the blocker and stop without claiming success.

## 3. Report and hand off

- **Success:** State that the Jicofo archive release completed; include run URL and release URL if available. Then tell the user: “请在已配置上述参数的环境中运行 `deploy/deploy-jicofo.sh`，按脚本提示确认后完成 Jicofo 服务部署。” Stop. Do not run the script or use SSH.
- **Failure or cancellation:** Report the actual terminal conclusion and run URL. Do not state that a release is available or give the success handoff.
- **Monitoring blocked:** State that dispatch was accepted but the final result could not be verified; include run URL/ID and stop.

## Hard boundaries

- Never modify `deployment.env`, supply missing values, or trigger when required settings are incomplete.
- Never dispatch duplicate runs automatically.
- Never call SSH tools, upload files to servers, execute deployment scripts, or otherwise deploy.
- Never report success based only on dispatch acceptance; wait for the workflow's completed conclusion.
