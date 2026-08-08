#!/bin/bash
# =====================================================================
#  supportbadgers.org — publish a change
#  Double-click after you have changed something in tools/bodies/.
#
#  It rebuilds the pages, runs the checks, and only offers to publish if
#  they pass. If they do not pass it shows you what failed and stops —
#  that is the point of it.
#
#  HONEST LIMIT: this checks the site's own rules — links, images, the
#  crisis numbers, the wording rules, nothing leaking into a public repo.
#  It does not look at the pages. If you changed how something LOOKS,
#  open the preview and use your eyes as well.
# =====================================================================
set -uo pipefail
cd "$(dirname "$0")"

OWNER="nicholas-badgersupports"; REPO="fobsweb"; DOMAIN="supportbadgers.org"
bold=$'\e[1m'; red=$'\e[31m'; grn=$'\e[32m'; off=$'\e[0m'
die(){ printf "\n  ${red}stopped${off}  %s\n\n" "$*"; read -r -p "Press return to close. "; exit 1; }

printf "\n${bold}Publishing a change to %s${off}\n\n" "$DOMAIN"
find .git \( -name '*.lock' -o -name 'tmp_obj_*' \) -delete 2>/dev/null

command -v python3 >/dev/null || die "python3 is not installed."
command -v node    >/dev/null || die "node is not installed. Get it from nodejs.org."

printf "  rebuilding ...\n"
python3 tools/genfinder.py >/dev/null || die "the Resource Finder cards would not rebuild."
python3 tools/gen.py       >/dev/null || die "the pages would not rebuild."

printf "  checking ...\n\n"
if ! node ops/check.mjs; then
  printf "\n  ${red}Not publishing.${off} Fix what is listed above, or send me that list.\n\n"
  read -r -p "Press return to close. "; exit 1
fi

changed=$(git status --porcelain | wc -l | tr -d ' ')
if [ "$changed" = "0" ]; then
  printf "\n  Nothing changed. Nothing to publish.\n\n"; read -r -p "Press return to close. "; exit 0
fi

printf "\n${bold}About to publish %s changed file(s):${off}\n" "$changed"
git status --short | head -20
[ "$changed" -gt 20 ] && printf "  ... and %s more\n" "$((changed-20))"
printf "\n  ${bold}This goes public immediately.${off}\n"
read -r -p "  Publish? [y/N] " go
[[ "${go:-}" =~ ^[Yy] ]] || { printf "\n  Not published. Nothing changed on the live site.\n\n"; read -r -p "Press return to close. "; exit 0; }

read -r -p "  One line saying what changed: " msg
[ -n "${msg:-}" ] || msg="site update"

TOKEN="${GITHUB_TOKEN:-$(security find-generic-password -a "$OWNER" -s "fobsweb-publish" -w 2>/dev/null || true)}"
[ -n "$TOKEN" ] || die "no saved token. Run publish.command once first."
user=$(curl -sS -H "Authorization: Bearer $TOKEN" https://api.github.com/user | python3 -c 'import json,sys;print(json.load(sys.stdin).get("login",""))' 2>/dev/null)
[ -n "$user" ] || die "the saved token no longer works. Make a new one and run publish.command."

git add -A && git commit -q -m "$msg"
git push -q "https://$user:$TOKEN@github.com/$OWNER/$REPO.git" main || die "the push failed. Tell me and I will look."
printf "\n  ${grn}published${off}  %s\n" "$(git rev-parse --short HEAD)"

printf "\n  waiting for it to go live ...\n"
for i in $(seq 1 12); do
  sleep 10
  if curl -sS -m 20 "https://$DOMAIN/" 2>/dev/null | grep -q "Friends of Badger Supports\|not public yet"; then
    printf "  ${grn}ok${off}    https://%s is serving\n" "$DOMAIN"; break
  fi
done
printf "\n${bold}Done.${off} Open https://%s and check the page you changed.\n\n" "$DOMAIN"
read -r -p "Press return to close. "
