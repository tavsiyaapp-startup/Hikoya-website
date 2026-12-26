#!/usr/bin/env bash
# Hikoya auto-deploy: pulls the rolling build from GitHub Releases and extracts
# it into the web root. Run by cron every couple of minutes. Place this file at:
# <webroot>/deploy/deploy-pull.sh
#
# Safety: extracts with overwrite-merge only (never deletes). public/uploads/*,
# .env.production.local and old .next chunks are left untouched.
#
# NOTE: this build logs a one-line heartbeat on every run (what SHA it sees) to
# diagnose a stuck deploy, and cache-busts the release fetch so a stale CDN copy
# of the tiny SHA file can't pin the server to an old build. The heartbeat can
# be trimmed back to silent-on-idle once deploys are confirmed healthy again.

set -uo pipefail

REPO="tavsiyaapp-startup/Hikoya-website"
TAG="deploy-latest"
BASE="https://github.com/${REPO}/releases/download/${TAG}"

# This script sits in <webroot>/deploy, so the web root is its parent folder.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WEBROOT="$(dirname "$SCRIPT_DIR")"
MARKER="${SCRIPT_DIR}/deployed_sha.txt"
PKG_HASH_FILE="${SCRIPT_DIR}/pkg_hash.txt"
LOCK="${SCRIPT_DIR}/deploy.lock"
WORK="${SCRIPT_DIR}/work"

ts()  { date '+%Y-%m-%d %H:%M:%S'; }
log() { echo "[$(ts)] $*"; }

# A unique query per request bypasses any edge-cached redirect, so a CDN node
# that still holds the previous release's SHA/zip can't keep us on an old build.
CB="$(date +%s)-$$"
SHA_URL="${BASE}/BUILD_SHA.txt?cb=${CB}"
ZIP_URL="${BASE}/hikoya-build.zip?cb=${CB}"
NOCACHE=(-H "Cache-Control: no-cache" -H "Pragma: no-cache")

# --- single instance (portable lock via mkdir; clears a stale lock >30 min) ---
if [ -d "$LOCK" ] && [ -n "$(find "$LOCK" -maxdepth 0 -mmin +30 2>/dev/null)" ]; then
  log "removing stale lock"; rmdir "$LOCK" 2>/dev/null || true
fi
if ! mkdir "$LOCK" 2>/dev/null; then
  log "heartbeat: another run active; skipping"
  exit 0
fi
trap 'rmdir "$LOCK" 2>/dev/null || true; rm -rf "$WORK" 2>/dev/null || true' EXIT

# --- keep the on-view thumbnail cache bounded (runs EVERY tick, before the
# change gate). public/uploads/.thumbs grows as covers/avatars/manga pages are
# viewed; the app only prunes a thumbnail when its original is deleted, so on a
# tight inode/disk quota the still-live thumbnails eventually fill it and new
# uploads fail ("can't set a cover"). When over budget, evict the OLDEST
# thumbnails down to the target; each one regenerates on next view. Tune the two
# numbers to the host's real inode quota. ---
THUMBS_DIR="${WEBROOT}/public/uploads/.thumbs"
THUMB_BUDGET=18000   # start pruning above this many cached thumbnail files
THUMB_TARGET=12000   # prune back down to this (hysteresis — not every tick)
THUMB_HARD=40000     # above this it's a runaway: reset the whole cache in one go
if [ -d "$THUMBS_DIR" ] && [[ "$THUMBS_DIR" == *"/public/uploads/.thumbs" ]]; then
  TC="$(find "$THUMBS_DIR" -type f 2>/dev/null | wc -l | tr -d '[:space:]')"
  if [ "${TC:-0}" -gt "$THUMB_HARD" ]; then
    # Runaway: a sort over this many files would itself hammer an already-choked
    # disk. Drop the whole cache in one cheap operation; thumbnails regenerate on
    # next view. The path guard above keeps this rm scoped to .thumbs only.
    rm -rf "$THUMBS_DIR" 2>/dev/null || true
    log "thumbs prune: ${TC} files over hard limit ${THUMB_HARD}; reset the entire .thumbs cache"
  elif [ "${TC:-0}" -gt "$THUMB_BUDGET" ]; then
    EXCESS=$((TC - THUMB_TARGET))
    find "$THUMBS_DIR" -type f -printf '%T@ %p\n' 2>/dev/null \
      | sort -n \
      | head -n "$EXCESS" \
      | cut -d' ' -f2- \
      | xargs -r -d '\n' rm -f 2>/dev/null || true
    log "thumbs prune: ${TC} files over budget ${THUMB_BUDGET}; removed ~${EXCESS} oldest (target ${THUMB_TARGET})"
  fi
fi

# --- bound the Next.js runtime cache too (runs EVERY tick). The fetch cache
# under .next/cache (Next's server-side fetch() results) keeps growing BETWEEN
# deploys and is otherwise only cleared on a new build — so on a tight quota it
# fills the disk on its own over a few days. Clear the whole .next/cache when it
# is over budget; it regenerates on demand. (The deploy also clears it before an
# extract; this just closes the between-deploys gap.) ---
NEXT_CACHE="${WEBROOT}/.next/cache"
NEXT_CACHE_BUDGET=8000   # files; above this, drop the runtime cache
if [ -d "$NEXT_CACHE" ] && [[ "$NEXT_CACHE" == *"/.next/cache" ]]; then
  NC="$(find "$NEXT_CACHE" -type f 2>/dev/null | wc -l | tr -d '[:space:]')"
  if [ "${NC:-0}" -gt "$NEXT_CACHE_BUDGET" ]; then
    rm -rf "$NEXT_CACHE" 2>/dev/null || true
    log "next-cache prune: ${NC} files over budget ${NEXT_CACHE_BUDGET}; cleared .next/cache (regenerates)"
  fi
fi

# --- change gate (with a heartbeat so a stuck deploy is visible in the log) ---
REMOTE_SHA="$(curl -fsSL --max-time 30 "${NOCACHE[@]}" "$SHA_URL" | tr -d '[:space:]')"
RC=$?
LOCAL_SHA="$(tr -d '[:space:]' < "$MARKER" 2>/dev/null || true)"
log "heartbeat: sha_rc=${RC} remote=${REMOTE_SHA:-EMPTY} local=${LOCAL_SHA:-none}"

if [ -z "$REMOTE_SHA" ]; then
  log "no remote SHA (release unreachable from here); will retry next run"
  exit 0
fi
if [ "$REMOTE_SHA" = "$LOCAL_SHA" ]; then
  exit 0   # nothing new
fi

log "new build detected: ${REMOTE_SHA} (was: ${LOCAL_SHA:-none})"

# --- download ---
rm -rf "$WORK"; mkdir -p "$WORK"
ZIP="${WORK}/build.zip"
if ! curl -fsSL --max-time 600 "${NOCACHE[@]}" "$ZIP_URL" -o "$ZIP"; then
  log "ERROR: download failed; will retry next run"; exit 0
fi

# --- integrity check ---
if command -v unzip >/dev/null 2>&1; then
  if ! unzip -tqq "$ZIP" >/dev/null 2>&1; then
    log "ERROR: downloaded zip is corrupt; aborting (will retry next run)"; exit 0
  fi
fi

# --- free the Next.js runtime cache BEFORE extracting, so a build that has
# already grown .next/cache up to the file-count (inode) quota can still unpack
# the new chunks. The cache is regenerated on demand; clearing it loses nothing. ---
rm -rf "${WEBROOT}/.next/cache" 2>/dev/null || true

# --- extract (overwrite-merge; never deletes existing files) ---
log "extracting into ${WEBROOT} ..."
if command -v unzip >/dev/null 2>&1; then
  if ! unzip -oqq "$ZIP" -d "$WEBROOT"; then
    log "ERROR: extract failed"; exit 0
  fi
elif command -v python3 >/dev/null 2>&1; then
  if ! python3 - "$ZIP" "$WEBROOT" <<'PY'
import sys, zipfile
src, dest = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(src) as z:
    z.extractall(dest)
PY
  then
    log "ERROR: python extract failed"; exit 0
  fi
else
  log "ERROR: neither 'unzip' nor 'python3' is available; cannot extract"; exit 0
fi

# --- warn (do not auto-install) if dependencies changed ---
if command -v sha1sum >/dev/null 2>&1 && [ -f "${WEBROOT}/package.json" ]; then
  NEWH="$(sha1sum "${WEBROOT}/package.json" | cut -d' ' -f1)"
  OLDH="$(cat "$PKG_HASH_FILE" 2>/dev/null || true)"
  if [ -n "$OLDH" ] && [ "$NEWH" != "$OLDH" ]; then
    log "NOTE: package.json changed — run 'npm install --omit=dev' in ${WEBROOT} before Restart if the site errors."
  fi
  echo "$NEWH" > "$PKG_HASH_FILE"
fi

# --- record success + best-effort graceful restart (harmless if unsupported) ---
echo "$REMOTE_SHA" > "$MARKER"
mkdir -p "${WEBROOT}/tmp" 2>/dev/null && touch "${WEBROOT}/tmp/restart.txt" 2>/dev/null || true
log "deploy complete for ${REMOTE_SHA}. Press Restart in ISPmanager to apply."
