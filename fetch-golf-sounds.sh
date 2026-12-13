#!/usr/bin/env bash
# Fetch Cursor Golf's two sounds (cursor-golf.js) into sounds/golf/<slug>.mp3:
#   putt  — plays on the keystroke that fixes the line
#   cheer — plays after the putt on an Eagle
# Commons has no golf-putt recording, so both come from Freesound (CC0 only; the HQ preview mp3 is
# public, no login). Each is trimmed to a one-shot, downmixed to mono, loudness-normalised, faded and
# re-encoded. A missing file is fine: the game just stays silent. Credits: sounds/CREDITS.md.
# REQUIRES ffmpeg (brew install ffmpeg).
#
#   Re-fetch all:   ./fetch-golf-sounds.sh
#   Re-fetch one:   ./fetch-golf-sounds.sh cheer
#   Tweak a trim:   edit start/dur below, re-run that slug, re-audition in typing.html?lesson=golf
set -euo pipefail

command -v ffmpeg >/dev/null 2>&1 || { echo "ERROR: ffmpeg not found. Run: brew install ffmpeg"; exit 1; }
out="sounds/golf"; mkdir -p "$out"; tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
UA="PunctuatorsGame-sample-fetch/1.0 (https://github.com/exclaMachine/PunctuatorsGame)"

# slug | source mp3 | trim start (s) | trim dur (s)
ROWS=(
"putt|https://cdn.freesound.org/previews/512/512505_3482490-hq.mp3|0|2.4"     # pfranzen — "Minigolf putt, right into the hole!" (strike ~0.1s, rattle in the cup ~0.9–1.9s)
"cheer|https://cdn.freesound.org/previews/486/486219_2524442-hq.mp3|2.0|4.0"  # craigsmith — "Golf Crowd Reacts to Good Shot" (reaction starts ~2.1s)
)

want=("$@")
in_want(){ [ "${#want[@]}" -eq 0 ] && return 0; for w in "${want[@]}"; do [ "$w" = "$1" ] && return 0; done; return 1; }

ok=0; fail=0
for row in "${ROWS[@]}"; do
  IFS='|' read -r slug url start dur <<<"$row"
  in_want "$slug" || continue
  src="$tmp/$slug.mp3"
  echo "· $slug  (trim ${start}s +${dur}s)"
  if ! curl -fsSL -A "$UA" --max-time 60 -o "$src" "$url"; then echo "  ! download failed"; fail=$((fail+1)); continue; fi
  fade="$(awk -v d="$dur" 'BEGIN{printf "%.3f", (d-0.4>0?d-0.4:0)}')"
  if ffmpeg -y -loglevel error -ss "$start" -i "$src" -t "$dur" -ac 1 -ar 44100 \
       -af "loudnorm=I=-16:TP=-1.5:LRA=11,afade=t=in:st=0:d=0.01,afade=t=out:st=${fade}:d=0.4" \
       -codec:a libmp3lame -b:a 128k "$out/$slug.mp3"; then
    ok=$((ok+1)); echo "  -> $out/$slug.mp3"
  else echo "  ! ffmpeg convert failed"; fail=$((fail+1)); fi
done
echo "golf: $ok ok, $fail failed -> $out  (serve over http, not file://)"
