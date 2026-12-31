#!/bin/bash
# OpenShotDesigner local launcher: bundled Go server (no python/Xcode needed),
# serves the web app on fixed port 3000. Closing the browser tab auto-stops
# the server within a few seconds; no separate stop script is needed.
# If an older package's server still holds port 3000, it is stopped here
# (merged stop logic) and replaced by this package's server.
RES="$(cd "$(dirname "$0")/../Resources" && pwd)"
PORT=3000
URL="http://localhost:$PORT"
WANT="$(cat "$RES/version.txt" 2>/dev/null)"
HAVE="$(curl -s --max-time 2 "$URL/__version" 2>/dev/null)"
if [ -n "$HAVE" ] && [ "$HAVE" = "$WANT" ]; then
  open "$URL"
  exit 0
fi
if [ -n "$HAVE" ]; then
  # Old/different version still running: stop it (was the stop script's job).
  PID="$(lsof -ti tcp:$PORT 2>/dev/null)"
  [ -n "$PID" ] && kill $PID 2>/dev/null
  for i in $(seq 1 20); do
    curl -s -o /dev/null --max-time 1 "$URL" || break
    sleep 0.3
  done
fi
case "$(uname -m)" in
  arm64) BIN="$RES/server-arm64" ;;
  *)     BIN="$RES/server-amd64" ;;
esac
chmod +x "$BIN" 2>/dev/null
nohup "$BIN" >/tmp/openshotdesigner-server.log 2>&1 &
for i in $(seq 1 20); do
  if curl -s -o /dev/null --max-time 1 "$URL"; then break; fi
  sleep 0.3
done
open "$URL"
