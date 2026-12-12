# shellcheck shell=bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Guarded deletes for the repository's shell scripts (sourced, bash 3.2+). A script deletes or empties a folder only
# when the folder is empty or carries the marker file the script wrote into it when it created it. The convention is
# the platform CLI's own (`preview bundle --out`, packages/react-native/platform/cli/verbs/preview.js): a dot-file named
# `.astryx-<tool>` in the folder, written first, holding one "written by" line. packages/react-native/scripts/owned-dir.mjs is the same
# guard for Node scripts; packages/react-native/scripts/owned-dir.test.mjs tests both and every script route that uses them.
#
# Refused, with a message naming the path and the reason, and nothing removed: an empty path, a relative path (a `~`
# that was never expanded, a garbage line parsed from a log), a path holding a control character, a symbolic link
# (whatever it points at, marked or not), something that is not a folder, the filesystem root, the home folder, the
# working directory or a folder holding either, and a non-empty folder without the marker.
#
#   astryx_owned_check DIR MARKER        0: absent, empty or marked (ASTRYX_OWNED_STATE=absent|empty|marked)
#                                        1: refused (ASTRYX_OWNED_REFUSAL=<class>, ASTRYX_OWNED_WHY=<message>; the
#                                           message goes to stderr unless ASTRYX_OWNED_QUIET=1)
#   astryx_owned_rm DIR MARKER           removes DIR when the check passes (absent: nothing to do); 1 when refused
#   astryx_owned_rm_entries DIR MARKER NAME...
#                                        removes only the named entries inside DIR when the check passes
#   astryx_owned_mkdir DIR MARKER WRITER creates DIR (when the check passes) and writes the marker into it

ASTRYX_OWNED_STATE=''
ASTRYX_OWNED_REFUSAL=''
ASTRYX_OWNED_WHY=''

_astryx_owned_refuse() { # CLASS DIR REASON
  ASTRYX_OWNED_REFUSAL="$1"
  ASTRYX_OWNED_WHY="refused to delete or empty '$2': $3; nothing was removed"
  [ "${ASTRYX_OWNED_QUIET:-0}" = 1 ] || printf '%s\n' "$ASTRYX_OWNED_WHY" >&2
  return 1
}

astryx_owned_check() {
  local dir="${1-}" marker="${2-}" real held
  ASTRYX_OWNED_STATE=''; ASTRYX_OWNED_REFUSAL=''; ASTRYX_OWNED_WHY=''
  case "$marker" in .astryx-?*) ;; *) _astryx_owned_refuse marker "$dir" "the marker name '$marker' is not .astryx-<tool>"; return 1 ;; esac
  case "$marker" in */*|*[[:cntrl:]]*) _astryx_owned_refuse marker "$dir" "the marker name '$marker' is not a plain file name"; return 1 ;; esac
  [ -n "$dir" ] || { _astryx_owned_refuse empty "$dir" 'the path is empty'; return 1; }
  case "$dir" in *[[:cntrl:]]*) _astryx_owned_refuse garbage "$dir" 'the path holds a control character'; return 1 ;; esac
  case "$dir" in /*) ;; *) _astryx_owned_refuse relative "$dir" 'not an absolute path'; return 1 ;; esac
  if [ -L "$dir" ]; then _astryx_owned_refuse symlink "$dir" 'it is a symbolic link (never followed, marked or not)'; return 1; fi
  if [ ! -e "$dir" ]; then ASTRYX_OWNED_STATE=absent; return 0; fi
  [ -d "$dir" ] || { _astryx_owned_refuse not-folder "$dir" 'not a folder'; return 1; }
  real="$(CDPATH= cd -P -- "$dir" 2>/dev/null && pwd -P)" || { _astryx_owned_refuse unreadable "$dir" 'the folder cannot be entered'; return 1; }
  [ "$real" != / ] || { _astryx_owned_refuse root "$dir" 'it is the filesystem root'; return 1; }
  for held in "${HOME:-}" "$(pwd -P)"; do
    [ -n "$held" ] && [ -d "$held" ] || continue
    held="$(CDPATH= cd -P -- "$held" 2>/dev/null && pwd -P)" || continue
    case "$held/" in "$real"/*)
      if [ "$held" = "$real" ]; then _astryx_owned_refuse home "$dir" "it is the home folder or the working directory ($held)"
      else _astryx_owned_refuse home "$dir" "it holds the home folder or the working directory ($held)"; fi
      return 1 ;;
    esac
  done
  if [ -z "$(ls -A -- "$real" 2>/dev/null)" ]; then ASTRYX_OWNED_STATE=empty; return 0; fi
  if [ -f "$real/$marker" ] && [ ! -L "$real/$marker" ]; then ASTRYX_OWNED_STATE=marked; return 0; fi
  _astryx_owned_refuse foreign "$dir" "it is not empty and carries no $marker marker (this script did not create it)"
}

astryx_owned_rm() {
  astryx_owned_check "${1-}" "${2-}" || return 1
  [ "$ASTRYX_OWNED_STATE" = absent ] && return 0
  rm -rf -- "$1"
}

astryx_owned_rm_entries() {
  local dir="${1-}" marker="${2-}" name
  astryx_owned_check "$dir" "$marker" || return 1
  [ "$ASTRYX_OWNED_STATE" = absent ] && return 0
  shift 2
  for name in "$@"; do
    case "$name" in ''|.|..|*/*|*[[:cntrl:]]*) _astryx_owned_refuse entry "$dir/$name" 'an owned entry must be a plain name inside the folder'; return 1 ;; esac
  done
  for name in "$@"; do rm -rf -- "$dir/$name" || return 1; done
}

astryx_owned_mkdir() {
  local dir="${1-}" marker="${2-}" writer="${3:-a script in this repository}"
  astryx_owned_check "$dir" "$marker" || return 1
  mkdir -p -- "$dir" || return 1
  [ -f "$dir/$marker" ] || printf 'written by %s; only a folder carrying this file (or an empty one) is ever deleted or emptied by it\n' "$writer" > "$dir/$marker"
}
