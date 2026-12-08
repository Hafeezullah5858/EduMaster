#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
count=0
for test_file in "$ROOT"/scripts/tests/*.py; do
  python3 "$test_file"
  count=$((count + 1))
done
printf '\nAll %s Python static regression scripts passed.\n' "$count"

python3 "$(dirname "$0")/check-admissions-workflow.py"
