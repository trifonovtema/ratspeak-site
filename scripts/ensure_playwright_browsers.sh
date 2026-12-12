#!/usr/bin/env bash
# Checks that Playwright's Chromium is installed in the repo (.playwright),
# and says how to install it if not. Web Serial exists only in Chromium, so
# the e2e suite runs there alone.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-${ROOT_DIR}/.playwright}"

if ! ls -d "${PLAYWRIGHT_BROWSERS_PATH}"/chromium_headless_shell-* >/dev/null 2>&1; then
  echo "Playwright Chromium is missing in ${PLAYWRIGHT_BROWSERS_PATH}."
  echo "Install it with:"
  echo "  make e2e-install"
  echo "or:"
  echo "  cd ${ROOT_DIR} && PLAYWRIGHT_BROWSERS_PATH=${PLAYWRIGHT_BROWSERS_PATH} pnpm exec playwright install chromium"
  exit 1
fi
