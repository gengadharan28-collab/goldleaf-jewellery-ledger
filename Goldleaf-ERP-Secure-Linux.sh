#!/usr/bin/env bash
# Goldleaf ERP · Secure Linux Desktop Launcher (v2.39.15 · Universal Local Screen-Recorder Blocker)
set -euo pipefail
ERP_URL="${1:-https://gengadharan28-collab.github.io/goldleaf-jewellery-ledger/}"
UA_TAG="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 GoldleafLinuxApp/11"
PROFILE_DIR="${HOME}/.local/share/goldleaf-secure-erp"
mkdir -p "${PROFILE_DIR}"

BROWSER_BIN=""
for candidate in google-chrome microsoft-edge chromium-browser chromium brave-browser; do
  if command -v "${candidate}" >/dev/null 2>&1; then
    BROWSER_BIN="$(command -v "${candidate}")"
    break
  fi
done

if [ -z "${BROWSER_BIN}" ]; then
  echo "Please install Chromium, Google Chrome, or Microsoft Edge to run Goldleaf ERP Secure on Linux."
  exit 1
fi

"${BROWSER_BIN}" --app="${ERP_URL}" --user-data-dir="${PROFILE_DIR}" --user-agent="${UA_TAG}" --disable-extensions --class="GoldleafSecureERP" >/dev/null 2>&1 &
APP_PID=$!

# Universal Linux X11 / Wayland / PipeWire Screen-Recorder Watchdog
while kill -0 "${APP_PID}" 2>/dev/null; do
  REC_HIT="$(ps -eo comm=,args= 2>/dev/null | grep -E '^(obs|simplescreenrecorder|kazam|peek|kooha|wf-recorder|gpu-screen-recorder|vokoscreenNG|recordmydesktop|byzanz-record|flameshot|scrot|gnome-screenshot|spectacle)\b|ffmpeg.*(x11grab|pipewire)|gst-launch.*ximagesrc' | grep -v grep | head -n 1 || true)"
  if [ -n "${REC_HIT}" ]; then
    if command -v xdotool >/dev/null 2>&1; then
      for wid in $(xdotool search --pid "${APP_PID}" 2>/dev/null || true); do
        xdotool windowminimize "${wid}" 2>/dev/null || true
      done
    fi
  fi
  sleep 0.6
done
