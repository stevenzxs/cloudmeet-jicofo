# Jicofo Deployment Tooling Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add automatic version allocation, a parameter-validated Jicofo deployment script, a GitHub Actions archive release workflow, and a help skill that reports readiness and hands deployment to the user.

**Architecture:** Keep release version allocation in a small Node.js CLI under `deploy/`, with a JSON ledger and focused Node tests. Actions allocates and commits the ledger before building the Maven archive, then publishes the archive; a separate local deployment script validates required inputs and is never run by Actions or the skill. The skill checks its declared deployment parameters, dispatches and tracks the workflow, and gives a manual deployment handoff only on success.

**Execution ruling:** Bash execution tests cannot run in this Windows environment because only a WSL shim is present and it cannot resolve `D:\` paths. Deployment script checks use static ordering assertions; actual remote behavior remains unexecuted and is out of scope.

**Tech Stack:** Node.js built-in modules and `node:test`, GitHub Actions YAML, Maven, Bash deployment script, Markdown skill.

**Spec:** `docs/superpowers/specs/2026-12-03-jicofo-deploy-tooling-design.md`

## Global Constraints

- Use the Maven archive produced by `mvn install` as the published artifact.
- Do not change Jicofo runtime code or the Maven `-SNAPSHOT` source version.
- The skill must stop on missing/incomplete deployment parameters and must not invent values.
- Workflow dispatch acceptance is not release success; wait for a terminal run conclusion.
- GitHub Actions and the skill must not connect to servers or execute remote deployment.
- Do not store real credentials in source, tests, workflow defaults, or skill output.

## Review Focus

- Malformed, unsupported, or exhausted version ledger values must fail without overwriting the ledger; test invalid schema/version and max version.
- Concurrent allocation must not silently replace a competing ledger update; test temporary-file collision/failure behavior or implement guarded commit strategy.
- Missing, blank, or unsafe deployment parameters must stop before any service mutation; test parameter validation paths.
- Workflow failure/cancellation must not be described as a successful release; test skill instructions explicitly cover terminal conclusions.
- Dispatch success with monitoring unavailable must not be reported as release success; test skill instructions require stopping and reporting the monitoring block.

---

### Task 1: Version ledger allocator

**Files:**
- Create: `deploy/version-ledger.cjs`
- Create: `deploy/version-ledger.json`
- Create: `deploy/version-ledger.test.cjs`
- Create: `deploy/workflow.test.cjs`

**Interfaces:**
- Produces `parseVersion(version)`, `nextVersion(version)`, and `allocate({ ledgerPath, runId, now })`; CLI accepts `--ledger=PATH --run-id=ID --output=PATH` and emits JSON containing the allocated version and updated ledger.
- Version format is strict `major.minor.patch` numeric SemVer without leading zeroes; all components are safe non-negative integers. Allocation increments patch, with carry into minor then major.

- [x] **Step 1: Write Node tests** for version increments/carry, malformed versions, unsupported schema, allocation metadata, and failed write preserving the existing ledger.
- [x] **Step 2: Run `node --test deploy/version-ledger.test.cjs`** and confirm failures before implementation.
- [x] **Step 3: Implement allocator and CLI** using atomic temp-file write/rename; seed ledger at `0.0.0` with null allocation, so first allocated version is `0.0.1`.
- [x] **Step 4: Run `node --test deploy/version-ledger.test.cjs`** and confirm all tests pass.
- [x] **Step 5: Add workflow contract tests** asserting dispatch trigger, version allocation and ledger commit before build, archive production, release upload, minimal permissions, and absence of deployment/SSH actions.

### Task 2: Deployment script with fail-fast parameter validation

**Files:**
- Create: `deploy/deploy-jicofo.sh`
- Create: `deploy/deploy-jicofo.test.cjs`

**Interfaces:**
- Script requires explicit `JICOFO_HOST`, `JICOFO_SSH_USER`, `JICOFO_INSTALL_DIR`, and `JICOFO_ARCHIVE`; optional `JICOFO_SERVICE_NAME` defaults to `jicofo`.
- The script validates non-empty values, archive existence, and required local commands before making changes, then uploads/extracts the archive and restarts the named service via SSH. It prints the target host and install directory before mutation.
- The skill does not execute this script; it only tells the user to run it after successful release.

- [x] **Step 1: Write tests** asserting required settings, archive existence, and command checks occur before SSH mutation. (Ruling: use static assertions because this environment lacks a working Bash path mapping; see execution ruling above.)
- [x] **Step 2: Run `node --test deploy/deploy-jicofo.test.cjs`** and confirm failure against the absent script.
- [x] **Step 3: Implement script** with `set -euo pipefail`, explicit environment validation, safe quoting, command checks, and confirmation before remote mutation; no credentials are accepted as CLI literals.
- [x] **Step 4: Run `node --test deploy/deploy-jicofo.test.cjs`** and confirm validation tests pass.

### Task 3: GitHub Actions archive release workflow

**Files:**
- Create: `.github/workflows/release-jicofo.yml`
- Modify: `deploy/workflow.test.cjs`

**Interfaces:**
- `workflow_dispatch` on `main` only; use least-privilege `contents: write` for ledger commit and GitHub Release publication.
- Allocate version and commit updated ledger before Maven build; build with JDK/Maven compatible with repository requirements, producing `jicofo/target/jicofo-1.1-SNAPSHOT-archive.zip`.
- Publish the archive as `jicofo-<allocated-version>-archive.zip` on a GitHub Release tagged `v<allocated-version>`; do not alter Maven project version.
- Workflow contains no server credentials, SSH, or deployment steps.

- [x] **Step 1: Extend contract tests** for job ordering, archive naming, release/tag commands, branch guard, and prohibition of deploy/SSH.
- [x] **Step 2: Run `node --test deploy/workflow.test.cjs`** and confirm failures before workflow creation.
- [x] **Step 3: Implement workflow** with checkout/setup actions, allocation output handoff, ledger commit/push, Maven build, and release asset upload.
- [x] **Step 4: Run `node --test deploy/workflow.test.cjs`** and review the YAML for expressions and artifact paths. (Workflow runtime not dispatched.)

### Task 4: Jicofo help skill

**Files:**
- Create: `skills/jitsi-jicofo-help/SKILL.md`

**Interfaces:**
- Skill triggers on Jicofo release/deployment requests; checks the four required deployment settings from a repository-local deployment configuration file without printing secret values.
- If file/settings are missing or incomplete, report exact missing setting names and stop without dispatch.
- If complete, dispatch `release-jicofo.yml` on `main`, monitor that exact run to terminal status; never retry automatically.
- On success, include run/release links and tell user to execute `deploy/deploy-jicofo.sh`; on failure/cancel/monitoring block, report actual status and do not suggest release succeeded.

- [x] **Step 1: Write the skill instructions** specifying config validation, secret masking, exact Actions dispatch/monitor behavior, handoff wording, and hard boundary against SSH/deployment execution.
- [x] **Step 2: Review against `skills/cloudmeet-msi-help/SKILL.md`** for consistent failure handling while adapting repository/workflow/artifact names.

### Task 5: End-to-end local verification

**Files:**
- Verify all files from Tasks 1–4.

- [x] **Step 1: Run** `node --test deploy/*.test.cjs` and confirm all deployment tooling tests pass (8 tests).
- [x] **Step 2: Run** `mvn test`; compilation is blocked by unresolved JXMPP `jid` classes in `jicofo-common`.
- [x] **Step 3: Inspect** `git diff --check` and `git status --short`; only intended tooling, skill, workflow, and plan/spec files are present.
- [x] **Step 4: Summarize** validation and environment limitations; no release or deployment was triggered.
