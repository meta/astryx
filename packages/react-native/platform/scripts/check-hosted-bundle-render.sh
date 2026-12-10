#!/bin/bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# The hosted-bundle render gate (macOS only): a preview bundle `astryx-react-native preview bundle` wrote must render
# in the host app on the iOS Simulator — not only through the dev-server route. Every hosted bundle from
# 0.0.1-rc.6 to rc.11 threw `undefined is not a function` at start (the bundle's prelude read an ESM module as
# CommonJS) while dev-server previews worked, so no earlier gate saw it. The release smoke's `bundle-entry` check
# (scripts/release/release-smoke.mjs) catches that class hermetically; this script is the other half, the real thing:
# the packed CLI writes the bundle, `preview serve` serves it on loopback, the Astryx build under test opens the
# preview link on a booted simulator you name, the confirmation is accepted, and the screen is read back through
# accessibility (idb): the project's heading must be on screen and none of the Preview route's error screens.
#
#   platform/scripts/check-hosted-bundle-render.sh --tarball <package .tgz> --app <AstryxNeutralRN.app (iphonesimulator)>
#        --udid <booted simulator> --out <evidence dir> [--app-dir <a React Native app with node_modules, default the folder the repository's .doc-app file names>]
#        [--priority P0..P3, default P2] [--port 8089] [--timeout 120] [--expect <heading, default "Hosted smoke">] [--keep]
#   platform/scripts/check-hosted-bundle-render.sh --bundle-dir <folder preview bundle wrote> --expect <heading> --app … --udid … --out …
#
# With --tarball the bundle is the one the release smoke's `preview-bundle` check writes (its one-heading, one-button
# project: `--only preview-bundle --keep`), served by the packed CLI; with --bundle-dir any bundle folder is served by
# this checkout's CLI and `--expect` names what the project draws first. Writes <out>/summary.txt (one PASS/FAIL/INFO
# line per step, then `RESULT PASS|FAIL`), the serve log, the accessibility dumps and the screenshots. Exit 0 PASS,
# 1 FAIL, 2 usage, 3 the machine lacks something (not macOS, no idb, the device not booted, the port in use, another
# installed app registering the link scheme — iOS may hand the link to it, so the device's owner removes it first).
# A PASS needs the project's frame from the process this script launched, after a download from its own server.
# Shared-machine rules: the simulator is one that is already booted (never created, booted, erased, shut down or
# deleted here); the part that drives it (install the app under test, launch, open the link, taps, read-back,
# screenshots) runs under `astryx-slot --priority <P> window`, the machine-wide one-window-at-a-time ticket, when that
# command exists (the ticket is logged either way); only the app under test is touched: uninstalled (its data with it,
# so no earlier project or cached bundle can stand in), installed, launched, and terminated at the end; the bundle
# server is this script's child. Deletes are guarded (packages/react-native/scripts/owned-dir.sh): `--out` must be new, empty or a folder
# this script wrote before (it carries .astryx-hosted-bundle-render), and the release smoke's scratch app, parsed from
# the smoke's `kept:` line, is removed at the end only when it carries the smoke's .astryx-release-smoke marker; an
# empty, relative or garbage path, /, the home folder, a symbolic link or a folder anyone else wrote is refused and left
# alone. Internal: `--drive` runs the driving phase (what the ticket wraps); `--remove-kept <smoke log>` runs only that
# cleanup (the tests' entry, packages/react-native/scripts/owned-dir.test.mjs).
set -u

usage() { sed -n '2,/^set -u$/p' "$0" | sed '$d' >&2; exit 2; }
HERE="$(CDPATH= cd -- "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(CDPATH= cd -- "$HERE/../../../.." && pwd)"
# shellcheck source=../../scripts/owned-dir.sh
. "$HERE/../../scripts/owned-dir.sh" || { echo "cannot load $HERE/../../scripts/owned-dir.sh" >&2; exit 3; }
OUT_MARKER=.astryx-hosted-bundle-render
SMOKE_MARKER=.astryx-release-smoke # scripts/release/release-smoke.mjs writes it into its scratch app
A11Y="$HERE/hosted-bundle-a11y.py"
TARBALL=""; BUNDLE_DIR=""; APP=""; OUT=""; UDID=""; APP_DIR="$REPO/$(head -n1 "$REPO/.doc-app" 2>/dev/null)"; PRIORITY=P2; PORT=8089; TIMEOUT=120; EXPECT=""; KEEP=0
DRIVE=0; BUNDLE_ID=""; LINK=""; NAME=""; REMOVE_KEPT=""; REMOVE_KEPT_SET=0
while [ $# -gt 0 ]; do
  case "$1" in
    --tarball) TARBALL="${2:-}"; shift 2 ;;
    --bundle-dir) BUNDLE_DIR="${2:-}"; shift 2 ;;
    --app) APP="${2:-}"; shift 2 ;;
    --udid) UDID="${2:-}"; shift 2 ;;
    --out) OUT="${2:-}"; shift 2 ;;
    --app-dir) APP_DIR="${2:-}"; shift 2 ;;
    --priority) PRIORITY="${2:-}"; shift 2 ;;
    --port) PORT="${2:-}"; shift 2 ;;
    --timeout) TIMEOUT="${2:-}"; shift 2 ;;
    --expect) EXPECT="${2:-}"; shift 2 ;;
    --keep) KEEP=1; shift ;;
    --drive) DRIVE=1; shift ;;
    --note) shift 2 ;; # what the ticket does, for `astryx-slot status` readers (the ticket records the command line)
    --bundle-id) BUNDLE_ID="${2:-}"; shift 2 ;;
    --link) LINK="${2:-}"; shift 2 ;;
    --name) NAME="${2:-}"; shift 2 ;;
    --remove-kept) REMOVE_KEPT="${2:-}"; REMOVE_KEPT_SET=1; shift 2 ;;
    -h|--help) usage ;;
    *) echo "unknown argument $1" >&2; usage ;;
  esac
done
# The release smoke's scratch app: the path its log's first `kept: ` line names, removed only through the guard.
kept_path() { grep '^kept: ' "$1" 2>/dev/null | head -1 | cut -c7-; }
remove_scratch() { astryx_owned_rm "$1" "$SMOKE_MARKER"; }
# Internal: only that cleanup, for the given smoke log. Exit 0 removed (or nothing there), 1 refused (stderr says why).
if [ "$REMOVE_KEPT_SET" = 1 ]; then remove_scratch "$(kept_path "$REMOVE_KEPT")"; exit $?; fi
[ -n "$APP" ] && [ -n "$OUT" ] && [ -n "$UDID" ] || usage
case "$PRIORITY" in P0|P1|P2|P3) ;; *) echo "--priority: P0, P1, P2 or P3" >&2; usage ;; esac
case "$PORT" in ''|*[!0-9]*) echo "--port: a number" >&2; usage ;; esac
case "$TIMEOUT" in ''|*[!0-9]*) echo "--timeout: seconds" >&2; usage ;; esac
# The evidence folder: every run replaces summary.txt, the logs, dumps and screenshots in it, so it is created with this
# script's marker, or is empty, or is one this script wrote before; anything else is refused.
case "$OUT" in /*) ;; *) OUT="$PWD/$OUT" ;; esac
astryx_owned_mkdir "$OUT" "$OUT_MARKER" 'packages/react-native/platform/scripts/check-hosted-bundle-render.sh (its --out evidence folder)' || { echo "--out: name a new or empty folder (one this script wrote before is reused)" >&2; exit 2; }
SUMMARY="$OUT/summary.txt"
log() { echo "$*" | tee -a "$SUMMARY"; }

# ---------------------------------------------------------------------------------------------------------------------
# The driving phase (runs under the window ticket): install the app under test, launch it, open the link, accept the
# prompts, read the screen back until a verdict or the timeout, screenshot, terminate the app. Exit 0 PASS, 1 FAIL.
if [ "$DRIVE" = 1 ]; then
  [ -n "$BUNDLE_ID" ] && [ -n "$LINK" ] && [ -n "$NAME" ] && [ -n "$EXPECT" ] || { echo '--drive needs --bundle-id, --link, --name, --expect' >&2; exit 2; }
  RESULT=1
  # idb starts a companion for the device on first use and leaves it running; stop it at the end only when none was
  # connected before this run (another lane's companion stays; never `idb kill`, which takes everyone's).
  HAD_COMPANION=1
  if idb list-targets 2>/dev/null | grep -F "$UDID" | grep -q 'No Companion Connected'; then HAD_COMPANION=0; fi
  drive_cleanup() {
    xcrun simctl terminate "$UDID" "$BUNDLE_ID" >/dev/null 2>&1
    if [ "$HAD_COMPANION" = 0 ]; then idb disconnect "$UDID" >>"$OUT/idb.log" 2>&1 && log "INFO  idb companion for $UDID (started by this run) disconnected"; fi
  }
  trap 'drive_cleanup' EXIT
  log "INFO  window ticket held (${ASTRYX_SLOT_KIND:-no astryx-slot on this machine; driving without a ticket}); driving $UDID"
  PREVIOUS="$(xcrun simctl get_app_container "$UDID" "$BUNDLE_ID" 2>/dev/null)"
  if [ -n "$PREVIOUS" ] && [ -f "$PREVIOUS/Info.plist" ]; then log "INFO  $BUNDLE_ID build $(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$PREVIOUS/Info.plist" 2>/dev/null) was installed on $UDID; uninstalled, the app under test replaces it"; fi
  # Uninstall first: a reinstall keeps the app's data, and the app restores its last project — with the bundle it
  # already had — so a run would read the previous run's screen without ever downloading this bundle (seen 11-11:
  # rc.11 after rc.12 at the same URL showed rc.12's frame; the server logged no GET).
  xcrun simctl terminate "$UDID" "$BUNDLE_ID" >/dev/null 2>&1
  xcrun simctl uninstall "$UDID" "$BUNDLE_ID" >>"$OUT/simctl.log" 2>&1
  xcrun simctl install "$UDID" "$APP" >>"$OUT/simctl.log" 2>&1 || { log "FAIL  simctl install $APP ($OUT/simctl.log)"; exit 1; }
  LAUNCHED="$(xcrun simctl launch "$UDID" "$BUNDLE_ID" 2>>"$OUT/simctl.log")" || { log "FAIL  simctl launch $BUNDLE_ID ($OUT/simctl.log)"; exit 1; }
  PID="${LAUNCHED##*: }"
  case "$PID" in ''|*[!0-9]*) log "FAIL  simctl launch printed no pid: $LAUNCHED"; exit 1 ;; esac
  sleep 5
  xcrun simctl openurl "$UDID" "$LINK" >>"$OUT/simctl.log" 2>&1 || { log "FAIL  simctl openurl ($OUT/simctl.log)"; exit 1; }
  log "PASS  app installed and launched (pid $PID); preview link opened"
  DUMP="$OUT/a11y.json"; STEP=0; OPENED_PROMPT=0; OPENED_PROJECT=0; VERDICT=""; CODE=2
  DEADLINE=$(( $(date +%s) + TIMEOUT ))
  while [ "$(date +%s)" -lt "$DEADLINE" ]; do
    STEP=$((STEP + 1))
    idb ui describe-all --api axbridge --udid "$UDID" --json > "$DUMP" 2>>"$OUT/idb.log" || { sleep 2; continue; }
    # The screen must belong to the app under test: another app registering the same link scheme can take the link.
    FRONT="$(python3 "$A11Y" app-pid "$DUMP")"
    if [ -n "$FRONT" ] && [ "$FRONT" != "$PID" ] && [ "$OPENED_PROMPT" = 0 ] && ! python3 "$A11Y" labels "$DUMP" | grep -q $'\tOpen in ' ; then
      FRONT_NAME="$(xcrun simctl spawn "$UDID" launchctl procinfo "$FRONT" 2>/dev/null | sed -n 's/^[[:space:]]*program = //p' | head -1)"
      CODE=1; VERDICT="FAIL the screen belongs to pid $FRONT (${FRONT_NAME:-another app}), not the app under test (pid $PID): another installed app took the $LINK link"
      break
    fi
    # The system's "Open in “<app>”?" prompt for a link opened from outside the app.
    if [ "$OPENED_PROMPT" = 0 ] && python3 "$A11Y" labels "$DUMP" | grep -q $'\tOpen in ' ; then
      XY="$(python3 "$A11Y" button "$DUMP" Open)"
      if [ -n "$XY" ]; then idb ui tap --udid "$UDID" $XY >>"$OUT/idb.log" 2>&1; OPENED_PROMPT=1; log "INFO  step $STEP: system prompt \"Open in …?\" — tapped Open"; sleep 2; continue; fi
    fi
    if [ "$OPENED_PROJECT" = 0 ]; then
      XY="$(python3 "$A11Y" button "$DUMP" preview-confirm-open)"; [ -n "$XY" ] || XY="$(python3 "$A11Y" button "$DUMP" 'Open project')"
      if [ -n "$XY" ]; then
        cp "$DUMP" "$OUT/a11y-confirm.json"; xcrun simctl io "$UDID" screenshot "$OUT/confirm.png" >/dev/null 2>&1
        idb ui tap --udid "$UDID" $XY >>"$OUT/idb.log" 2>&1; OPENED_PROJECT=1; log "INFO  step $STEP: confirmation \"Open ${NAME}?\" — tapped Open project"; sleep 3; continue
      fi
    fi
    VERDICT="$(python3 "$A11Y" verdict "$DUMP" "$NAME" "$EXPECT")"; CODE=$?
    if [ "$CODE" = 1 ]; then
      # The error screen: expand Details once so the dump and the screenshot carry the message.
      XY="$(python3 "$A11Y" button "$DUMP" preview-error-details)"; [ -n "$XY" ] || XY="$(python3 "$A11Y" button "$DUMP" Details)"
      if [ -n "$XY" ]; then idb ui tap --udid "$UDID" $XY >>"$OUT/idb.log" 2>&1; sleep 1.5; idb ui describe-all --api axbridge --udid "$UDID" --json > "$DUMP" 2>>"$OUT/idb.log"; VERDICT="$(python3 "$A11Y" verdict "$DUMP" "$NAME" "$EXPECT")"; fi
      break
    fi
    [ "$CODE" = 0 ] && break
    sleep 2
  done
  xcrun simctl io "$UDID" screenshot "$OUT/render.png" >/dev/null 2>&1 && log "INFO  screenshot $OUT/render.png"
  python3 "$A11Y" labels "$DUMP" > "$OUT/a11y-labels.txt" 2>/dev/null
  [ "$OPENED_PROJECT" = 1 ] || log "FAIL  the confirmation screen (Open project) never appeared within ${TIMEOUT}s: $(head -c 300 "$OUT/a11y-labels.txt" | tr '\n\t' ' ')"
  case "$CODE" in
    0) log "PASS  rendered: $VERDICT — the hosted bundle's first frame is on screen with no error screen (${STEP} reads)"; [ "$OPENED_PROJECT" = 1 ] && RESULT=0 ;;
    1) log "FAIL  $VERDICT" ;;
    *) log "FAIL  no first frame within ${TIMEOUT}s: ${VERDICT:-no accessibility dump}" ;;
  esac
  exit "$RESULT"
fi

# ---------------------------------------------------------------------------------------------------------------------
# The outer phase: the bundle, the server, the device check, then the driving phase under the window ticket.
: > "$SUMMARY"
if [ -n "$TARBALL" ] && [ -n "$BUNDLE_DIR" ]; then echo '--tarball and --bundle-dir exclude each other' >&2; usage; fi
if [ -z "$TARBALL" ] && [ -z "$BUNDLE_DIR" ]; then usage; fi
if [ -n "$BUNDLE_DIR" ] && [ -z "$EXPECT" ]; then echo '--bundle-dir needs --expect <the heading the project draws first>' >&2; usage; fi
[ -n "$EXPECT" ] || EXPECT="Hosted smoke"
SERVER_PID=""; SCRATCH=""; SMOKE_RAN=0; RESULT=1
CLEANED=0
cleanup() {
  [ "$CLEANED" = 0 ] || return 0
  CLEANED=1
  if [ -n "$SERVER_PID" ]; then kill "$SERVER_PID" >/dev/null 2>&1; wait "$SERVER_PID" 2>/dev/null; fi
  if [ "$SMOKE_RAN" = 1 ] && [ "$KEEP" = 0 ]; then
    if ASTRYX_OWNED_QUIET=1 remove_scratch "$SCRATCH"; then
      [ "$ASTRYX_OWNED_STATE" = absent ] || log "INFO  scratch app removed: $SCRATCH"
    else
      log "FAIL  cleanup: ${ASTRYX_OWNED_WHY:-could not remove $SCRATCH}"; RESULT=1
    fi
  elif [ -n "$SCRATCH" ]; then log "INFO  scratch app kept: $SCRATCH"; fi
  if [ "$RESULT" = 0 ]; then log "RESULT PASS"; else log "RESULT FAIL"; fi
}
finish() { cleanup; exit "$RESULT"; }
# Every exit cleans up: a verdict, an interrupt, or an error the shell raises (the server never outlives the script).
trap 'RESULT=1; log "FAIL  interrupted"; finish' INT TERM
trap 'cleanup' EXIT

# Environment: macOS, Xcode's simctl, idb (the accessibility read-back and the taps), node, python3, curl.
if [ "$(uname -s)" != Darwin ]; then log "FAIL  environment: this gate needs macOS (the iOS Simulator)"; RESULT=3; finish; fi
for tool in xcrun idb node python3 curl; do
  command -v "$tool" >/dev/null 2>&1 || { log "FAIL  environment: $tool is not on PATH"; RESULT=3; finish; }
done
[ -d "$APP" ] && [ -f "$APP/Info.plist" ] || { log "FAIL  --app $APP is not an .app folder"; RESULT=2; finish; }
BUNDLE_ID="$(/usr/libexec/PlistBuddy -c 'Print CFBundleIdentifier' "$APP/Info.plist" 2>/dev/null)"
APP_BUILD="$(/usr/libexec/PlistBuddy -c 'Print CFBundleVersion' "$APP/Info.plist" 2>/dev/null)"
[ -n "$BUNDLE_ID" ] || { log "FAIL  $APP/Info.plist has no CFBundleIdentifier"; RESULT=2; finish; }
SCHEME="$(/usr/libexec/PlistBuddy -c 'Print CFBundleURLTypes:0:CFBundleURLSchemes:0' "$APP/Info.plist" 2>/dev/null)"
[ -n "$SCHEME" ] || { log "FAIL  $APP declares no URL scheme (CFBundleURLTypes): no preview link can open it"; RESULT=2; finish; }
log "INFO  app $BUNDLE_ID build ${APP_BUILD:-?} ($APP), link scheme $SCHEME://"
# The device: named by the caller, already booted; this script never boots, creates, erases, shuts down or deletes one.
DEVICE_LINE="$(xcrun simctl list devices 2>/dev/null | grep -F "($UDID)" | head -1 | sed 's/^ *//')"
[ -n "$DEVICE_LINE" ] || { log "FAIL  environment: no simulator $UDID on this machine (xcrun simctl list devices)"; RESULT=3; finish; }
case "$DEVICE_LINE" in *"(Booted)"*) log "INFO  device $DEVICE_LINE" ;; *) log "FAIL  environment: simulator $UDID is not booted ($DEVICE_LINE); this gate drives a booted device and boots none"; RESULT=3; finish ;; esac
if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then log "FAIL  environment: port $PORT is in use; pass --port"; RESULT=3; finish; fi
# No other installed app may register the link scheme: iOS hands `simctl openurl` to any one of them (11-11: a lane
# build on the shared device took the link and showed its own cached project). This script removes nothing that is
# not the app under test, so the device's owner clears them, or another device is named.
CONFLICTS="$(xcrun simctl listapps "$UDID" 2>/dev/null | plutil -convert json -o - - 2>/dev/null | python3 -c '
import json, plistlib, sys, urllib.parse
mine, scheme = sys.argv[1], sys.argv[2].lower()
apps = json.load(sys.stdin)
for bundle_id, info in sorted(apps.items()):
    if bundle_id == mine or info.get("ApplicationType") != "User": continue
    url = info.get("Bundle") or ""
    folder = urllib.parse.unquote(url[7:]) if url.startswith("file://") else url
    try:
        with open(folder.rstrip("/") + "/Info.plist", "rb") as handle: plist = plistlib.load(handle)
    except Exception: continue
    schemes = [s.lower() for t in plist.get("CFBundleURLTypes") or [] for s in t.get("CFBundleURLSchemes") or []]
    if scheme in schemes: print("%s (build %s)" % (bundle_id, plist.get("CFBundleVersion", "?")))
' "$BUNDLE_ID" "$SCHEME")"
if [ -n "$CONFLICTS" ]; then log "FAIL  environment: other apps on $UDID register the link scheme $SCHEME:// and may take the preview link — $(echo "$CONFLICTS" | tr '\n' ';' | sed 's/;$//; s/;/; /g'); remove them from this device (their owners) or name another device"; RESULT=3; finish; fi
log "PASS  $BUNDLE_ID is the only installed app registering $SCHEME://"

# The bundle: the release smoke's hosted project from the tarball (served by the packed CLI), or a given folder.
if [ -n "$TARBALL" ]; then
  [ -f "$TARBALL" ] || { log "FAIL  --tarball $TARBALL does not exist"; RESULT=2; finish; }
  log "INFO  tarball $(basename "$TARBALL") sha256 $(shasum -a 256 "$TARBALL" | cut -c1-64)"
  SMOKE_LOG="$OUT/release-smoke-preview-bundle.log"
  SMOKE_RAN=1
  node "$REPO/scripts/release/release-smoke.mjs" "$TARBALL" --app-dir "$APP_DIR" --only preview-bundle --keep > "$SMOKE_LOG" 2>"$OUT/release-smoke-preview-bundle.stderr.log"
  SMOKE_STATUS=$?
  SCRATCH="$(kept_path "$SMOKE_LOG")"
  grep -E '^(PASS|FAIL) preview-bundle' "$SMOKE_LOG" | cut -c1-400 | tee -a "$SUMMARY"
  [ "$SMOKE_STATUS" = 0 ] && [ -n "$SCRATCH" ] || { log "FAIL  release smoke preview-bundle (exit $SMOKE_STATUS; $SMOKE_LOG)"; finish; }
  BUNDLE_DIR="$SCRATCH/hosted-bundle"
  CLI="$SCRATCH/node_modules/@astryxdesign/react-native/platform/cli/index.js"
else
  CLI="$REPO/packages/react-native/platform/cli/index.js"
fi
[ -f "$BUNDLE_DIR/ios/index.js" ] || { log "FAIL  $BUNDLE_DIR has no ios/index.js"; finish; }
[ -f "$BUNDLE_DIR/preview-manifest.json" ] || { log "FAIL  $BUNDLE_DIR has no preview-manifest.json"; finish; }
MODULE="$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1])).get("module",""))' "$BUNDLE_DIR/preview-manifest.json")"
NAME="$(python3 -c 'import json,sys; m=json.load(open(sys.argv[1])); print(m.get("name") or m.get("module",""))' "$BUNDLE_DIR/preview-manifest.json")"
[ -n "$MODULE" ] || { log "FAIL  preview-manifest.json names no module"; finish; }
log "INFO  bundle $BUNDLE_DIR: $MODULE (\"$NAME\"), ios/index.js $(stat -f %z "$BUNDLE_DIR/ios/index.js") bytes"

# Serve it on loopback with `preview serve --no-build` (the folder was just written; the route the CLI documents for a simulator).
node "$CLI" preview serve --out "$BUNDLE_DIR" --no-build --host 127.0.0.1 --port "$PORT" --no-color > "$OUT/serve-bundle.log" 2>&1 &
SERVER_PID=$!
for _ in 1 2 3 4 5 6 7 8 9 10; do curl -sI "http://127.0.0.1:$PORT/ios/index.js" > "$OUT/serve-head.txt" 2>/dev/null && break; sleep 0.5; done
if ! grep -qi '^HTTP/1.1 200' "$OUT/serve-head.txt" 2>/dev/null; then log "FAIL  preview serve-bundle did not answer on 127.0.0.1:$PORT ($OUT/serve-bundle.log)"; finish; fi
CT="$(grep -i '^Content-Type:' "$OUT/serve-head.txt" | tr -d '\r' | cut -d' ' -f2-)"
case "$CT" in application/javascript*|text/javascript*) log "PASS  serve-bundle: 200, Content-Type $CT (the Preview loader accepts a typed script over http on this device)" ;; *) log "FAIL  serve-bundle: Content-Type '$CT' is not JavaScript; the Preview loader refuses it over http"; finish ;; esac
# The link the CLI printed (exactly what a developer gets, `p=` block included), not one rebuilt here.
LINK="$(grep '^Preview link: ' "$OUT/serve-bundle.log" | head -1 | sed 's/^Preview link: *//; s/  *(.*$//')"
[ -n "$LINK" ] || { log "FAIL  preview serve-bundle printed no 'Preview link:' line ($OUT/serve-bundle.log)"; finish; }
case "$LINK" in "$SCHEME://preview?"*) ;; *) log "FAIL  the printed link $LINK does not use the app's scheme $SCHEME://preview"; finish ;; esac
case "$LINK" in *"url=http%3A%2F%2F127.0.0.1%3A$PORT%2Fios%2Findex.js"*) ;; *) log "FAIL  the printed link does not carry the served ios bundle URL: $LINK"; finish ;; esac
log "INFO  preview link (as printed by serve-bundle) $LINK"

# The driving phase, under the machine's one-window-at-a-time ticket when astryx-slot exists (shared-Mac rule), else directly.
DRIVE_ARGS=(--note "hosted-bundle render gate: uninstalls+reinstalls $BUNDLE_ID (build ${APP_BUILD:-?}) on $UDID, opens a preview link, reads the screen" --drive --app "$APP" --udid "$UDID" --out "$OUT" --bundle-id "$BUNDLE_ID" --link "$LINK" --name "$NAME" --expect "$EXPECT" --timeout "$TIMEOUT")
SLOT=""
if command -v astryx-slot >/dev/null 2>&1; then SLOT="$(command -v astryx-slot)"; elif [ -x "$HOME/bin/astryx-slot" ]; then SLOT="$HOME/bin/astryx-slot"; fi
if [ -n "$SLOT" ]; then
  log "INFO  waiting for the window ticket: astryx-slot --priority $PRIORITY window"
  ASTRYX_SLOT_KIND="astryx-slot --priority $PRIORITY window" "$SLOT" --priority "$PRIORITY" window -- bash "$0" "${DRIVE_ARGS[@]}"
  DRIVE_STATUS=$?
else
  bash "$0" "${DRIVE_ARGS[@]}"
  DRIVE_STATUS=$?
fi
# The app must have downloaded this bundle from this server: a frame drawn from anything else proves nothing.
if grep -q '^200 GET /ios/index.js' "$OUT/serve-bundle.log"; then log "PASS  the app downloaded ios/index.js from this server"
else log "FAIL  the app never downloaded ios/index.js from this server (its screen came from something else)"; DRIVE_STATUS=1; fi
[ "$DRIVE_STATUS" = 0 ] && RESULT=0
grep -E '^[0-9]{3} (GET|HEAD) ' "$OUT/serve-bundle.log" | sed 's/^/INFO  served: /' | tee -a "$SUMMARY" >/dev/null
finish
