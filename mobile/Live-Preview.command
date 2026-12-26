#!/bin/bash
set -euo pipefail
exec bash "$(dirname "$0")/../xishuipang-flat/Preview.command" "$@"
