#!/usr/bin/env bash
set -euo pipefail

fail() {
  printf 'Error: %s\n' "$1" >&2
  exit 2
}

required=(JICOFO_HOST JICOFO_SSH_USER JICOFO_INSTALL_DIR JICOFO_ARCHIVE)
for name in "${required[@]}"; do
  [[ -n "${!name:-}" ]] || fail "Required setting is missing: $name"
done

[[ -f "$JICOFO_ARCHIVE" ]] || fail "Jicofo archive file not found: $JICOFO_ARCHIVE"

for command in ssh scp; do
  command -v "$command" >/dev/null 2>&1 || fail "Required command not found: $command"
done

service_name=${JICOFO_SERVICE_NAME:-jicofo}
[[ "$service_name" =~ ^[a-zA-Z0-9_.@-]+$ ]] || fail 'Invalid JICOFO_SERVICE_NAME'
[[ "$JICOFO_INSTALL_DIR" =~ ^/[a-zA-Z0-9_./-]+$ ]] || fail 'JICOFO_INSTALL_DIR must be an absolute safe path'
[[ "$JICOFO_SSH_USER" =~ ^[a-zA-Z0-9_.-]+$ ]] || fail 'Invalid JICOFO_SSH_USER'
[[ "$JICOFO_HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || fail 'Invalid JICOFO_HOST'

printf 'Target: %s@%s:%s (service %s)\n' "$JICOFO_SSH_USER" "$JICOFO_HOST" "$JICOFO_INSTALL_DIR" "$service_name"
read -r -p 'Proceed with Jicofo deployment? [y/N] ' confirmation
[[ "$confirmation" == 'y' || "$confirmation" == 'Y' ]] || fail 'Deployment cancelled by user'

target="$JICOFO_SSH_USER@$JICOFO_HOST"
remote_archive="/tmp/cloudmeet-jicofo-deploy-$(date +%s)-$$.tar.gz"
scp -- "$JICOFO_ARCHIVE" "$target:$remote_archive"
ssh -- "$target" "set -eu; mkdir -p '$JICOFO_INSTALL_DIR'; tar -xzf '$remote_archive' -C '$JICOFO_INSTALL_DIR'; rm -f '$remote_archive'; sudo systemctl restart '$service_name'; sudo systemctl is-active --quiet '$service_name'"
printf 'Jicofo deployment completed on %s.\n' "$JICOFO_HOST"
