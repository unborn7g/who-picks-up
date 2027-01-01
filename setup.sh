#!/usr/bin/env bash
# Run this inside a new Fly.io Sprite. Safe to run again: it updates the code and keeps the data.
set -euo pipefail
REPO="${REPO:-unborn7g/who-picks-up}"
APP="${APP:-$HOME/who-picks-up}"
export WPU_DATA="${WPU_DATA:-$HOME/wpu-data}"
SUDO="$(command -v sudo || true)"

echo "1/5 Code"
if [ -d "$APP/.git" ]; then git -C "$APP" pull --ff-only; else git clone --depth 1 "https://github.com/$REPO.git" "$APP"; fi

echo "2/5 Readers for PDFs and photos (Ubuntu's own packages)"
if ! command -v tesseract >/dev/null || ! command -v pdftotext >/dev/null; then
  { $SUDO apt-get update -qq && $SUDO apt-get install -y -qq --no-install-recommends tesseract-ocr tesseract-ocr-eng poppler-utils; } \
    || echo "Those didn't install, so photos and PDFs stay off. Everything else works."
fi

echo "3/5 Tests"
cd "$APP" && node --test --test-reporter=dot "test/*.test.js"

echo "4/5 Web service"
# One small start file, so the service and the night shift always use the same folder for what they remember.
mkdir -p "$WPU_DATA"
printf '#!/bin/sh\ncd "%s" && WPU_DATA="%s" PORT=8080 exec "%s" server.js\n' "$APP" "$WPU_DATA" "$(command -v node)" > "$WPU_DATA/start.sh"
chmod +x "$WPU_DATA/start.sh"
# The service is called "http" because a Sprites 2 computer already has one with that name on its web address. Older ones spell the command another way.
if sprite-env services create --help 2>&1 | grep -q -- '--cmd'; then CMD=(--cmd "$WPU_DATA/start.sh" --http-port 8080); else CMD=(--http-port 8080 -- "$WPU_DATA/start.sh"); fi
sprite-env services create http "${CMD[@]}" </dev/null 2>&1 | tail -5 || true
up() { curl -fsS -m 3 localhost:8080/api/status >/dev/null 2>&1; }
for _ in 1 2 3 4 5; do up && break; sleep 2; done
up || { sprite-env services restart http </dev/null 2>&1 | tail -5 || true; for _ in 1 2 3 4 5; do up && break; sleep 2; done; }
up && echo "The page is up on port 8080." || echo "The page isn't up yet. Run: sprite-env services --help"

echo "5/5 First night shift"
node src/watch-add.js "https://raw.githubusercontent.com/$REPO/main/school/help.html" "$REPO"
node src/nightly.js
echo
echo "Done. Two things are set from outside the Sprite, with flyctl:"
echo "  Public link:  fly sprites config update -o <org> <sprite> --url-auth public"
echo "  Every night:  fly sprites automations create -o <org> <sprite> night --cron '0 2 * * *' --exec --after sleep_if_woken --timeout 15m -- /bin/sh -c 'cd $APP && WPU_DATA=$WPU_DATA $(command -v node) src/nightly.js'"
