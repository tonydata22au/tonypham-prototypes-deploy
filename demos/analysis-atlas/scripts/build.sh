#!/usr/bin/env bash
# public/ is the published site (tracked). next build refuses a public/_next folder, so move it aside and always put it back.
set -euo pipefail
cd "$(dirname "$0")/.."
moved=0
if [ -d public/_next ] && [ ! -e .published-public ]; then mv public .published-public; moved=1; fi
trap '[ "$moved" = 1 ] && [ ! -e public ] && mv .published-public public' EXIT
npx next build
