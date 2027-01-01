#!/usr/bin/env bash
# Run this inside a new Fly.io Sprite. Safe to run again: it updates the code and keeps the data.
set -euo pipefail
REPO="${REPO:-unborn7g/who-picks-up}"
APP="$HOME/who-picks-up"

echo "1/5 Code"
if [ -d "$APP/.git" ]; then git -C "$APP" pull --ff-only; else git clone --depth 1 "https://github.com/$REPO.git" "$APP"; fi

echo "2/5 Readers for PDFs and photos (Ubuntu's own packages)"
if ! command -v tesseract >/dev/null || ! command -v pdftotext >/dev/null; then
  sudo apt-get update -qq && sudo apt-get install -y -qq --no-install-recommends tesseract-ocr tesseract-ocr-eng poppler-utils
fi

echo "3/5 Tests"
cd "$APP" && node --test --test-reporter=dot "test/*.test.js"

echo "4/5 Web service"
if sprite-env services get web >/dev/null 2>&1; then sprite-env services restart web --no-stream || true
else sprite-env services create web --cmd "$(command -v node)" --args "server.js" --dir "$APP" --http-port 8080 --no-stream; fi

echo "5/5 First night shift"
node src/watch-add.js "https://raw.githubusercontent.com/$REPO/main/school/help.html" "$REPO"
node src/nightly.js
echo
echo "Done. Two things are set from outside the Sprite:"
echo "  Public link:  sprite config update --url-auth public"
echo "  Every night:  fly sprites automations create <sprite> night --cron '0 2 * * *' --exec --after sleep_if_woken --timeout 15m -- $(command -v node) $APP/src/nightly.js"
