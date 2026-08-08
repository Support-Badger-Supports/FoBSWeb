#!/bin/bash
# =====================================================================
#  supportbadgers.org — publish
#  Double-click this file. It does the whole job and stops if anything
#  is wrong. Safe to run again; it picks up wherever it got to.
#
#  What it does, in order:
#    1. clears git lock files (see the note below)
#    2. asks for a GitHub token, once, and can remember it in your Keychain
#    3. creates the repository if it does not exist
#    4. commits anything uncommitted and pushes
#    5. turns on GitHub Pages and sets the custom domain
#    6. waits for the certificate, then turns on Enforce HTTPS
#    7. reads the live site back and tells you what it actually saw
#
#  HONEST LIMITS, so you know what this cannot do for you:
#    - It cannot make the token. GitHub only shows a token once, to you.
#    - It will not force-push or delete anything. If GitHub and your folder
#      disagree it stops and says so rather than choosing a winner.
#    - The certificate is GitHub's to issue. If it is slow, the script says
#      so and exits cleanly; run it again later and it resumes.
# =====================================================================
set -uo pipefail
cd "$(dirname "$0")"

OWNER="nicholas-badgersupports"
REPO="fobsweb"
DOMAIN="supportbadgers.org"
API="https://api.github.com"

bold=$'\e[1m'; dim=$'\e[2m'; red=$'\e[31m'; grn=$'\e[32m'; ylw=$'\e[33m'; off=$'\e[0m'
say()  { printf "%s\n" "$*"; }
ok()   { printf "  ${grn}ok${off}    %s\n" "$*"; }
warn() { printf "  ${ylw}note${off}  %s\n" "$*"; }
die()  { printf "\n  ${red}stopped${off}  %s\n\n" "$*"; printf "Nothing was broken. Fix that and run this again.\n\n"; read -r -p "Press return to close. "; exit 1; }

printf "\n${bold}Publishing %s${off}\n\n" "$DOMAIN"

# --- 0. git locks -----------------------------------------------------
# The folder was prepared over the desktop bridge, which can create files
# but cannot delete them, so git's own lock files were left behind. Git
# refuses to do anything while index.lock exists, and the error it gives
# ("Unable to create index.lock: File exists") reads like a broken repo.
# This is the one bit of cleanup that has to happen from your side.
locks=$(find .git -name '*.lock' -o -name 'tmp_obj_*' 2>/dev/null | wc -l | tr -d ' ')
if [ "${locks:-0}" -gt 0 ]; then
  find .git \( -name '*.lock' -o -name 'tmp_obj_*' \) -delete 2>/dev/null
  ok "cleared $locks leftover git lock file(s)"
fi

command -v git >/dev/null || die "git is not installed. Install the Xcode command line tools: xcode-select --install"
[ -f index.html ] || die "this script must sit in the site folder, next to index.html"

# --- 1. the token -----------------------------------------------------
TOKEN="${GITHUB_TOKEN:-}"
if [ -z "$TOKEN" ]; then
  TOKEN=$(security find-generic-password -a "$OWNER" -s "fobsweb-publish" -w 2>/dev/null || true)
  [ -n "$TOKEN" ] && ok "using the token saved in your Keychain"
fi
if [ -z "$TOKEN" ]; then
  say ""
  say "${bold}One-time setup: a GitHub token${off}"
  say "  1. Open  https://github.com/settings/tokens/new"
  say "  2. Note: ${bold}fobsweb publish${off}   Expiration: 90 days"
  say "  3. Tick ${bold}repo${off}  (the whole box — it needs to create the repo and turn on Pages)"
  say "  4. Generate token, then copy it."
  say ""
  say "  ${dim}It is only shown once. This script can save it to your Keychain so you"
  say "  never type it again. You can revoke it any time on that same page.${off}"
  say ""
  read -r -s -p "  Paste the token here (it will not appear as you type): " TOKEN
  say ""; say ""
  [ -n "$TOKEN" ] || die "no token given"
fi

gh() { # gh METHOD PATH [json]
  local m="$1" p="$2" d="${3:-}"
  if [ -n "$d" ]; then
    curl -sS -X "$m" -H "Authorization: Bearer $TOKEN" \
      -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
      -d "$d" "$API$p"
  else
    curl -sS -X "$m" -H "Authorization: Bearer $TOKEN" \
      -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28" \
      "$API$p"
  fi
}
ghcode() { curl -sS -o /dev/null -w '%{http_code}' -X "${1}" -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/vnd.github+json" "$API${2}"; }

user=$(gh GET /user | /usr/bin/python3 -c 'import json,sys;print(json.load(sys.stdin).get("login",""))' 2>/dev/null)
[ -n "$user" ] || die "GitHub would not accept that token. Check you copied all of it, and that it has the 'repo' box ticked."
ok "signed in to GitHub as $user"

if [ -z "${GITHUB_TOKEN:-}" ] && ! security find-generic-password -a "$OWNER" -s "fobsweb-publish" -w >/dev/null 2>&1; then
  read -r -p "  Save this token to your Keychain so you never type it again? [y/N] " keep
  if [[ "${keep:-}" =~ ^[Yy] ]]; then
    security add-generic-password -a "$OWNER" -s "fobsweb-publish" -w "$TOKEN" -U 2>/dev/null && ok "saved to Keychain"
  fi
fi

# --- 2. the repository ------------------------------------------------
code=$(ghcode GET "/repos/$OWNER/$REPO")
if [ "$code" = "404" ]; then
  say ""; say "  creating $OWNER/$REPO ..."
  out=$(gh POST /user/repos "{\"name\":\"$REPO\",\"private\":false,\"description\":\"supportbadgers.org — Friends of Badger Supports\",\"has_issues\":false,\"has_wiki\":false,\"has_projects\":false}")
  echo "$out" | grep -q '"full_name"' || die "could not create the repository. GitHub said: $(echo "$out" | head -c 300)"
  ok "created $OWNER/$REPO (public)"
elif [ "$code" = "200" ]; then
  info=$(gh GET "/repos/$OWNER/$REPO" | /usr/bin/python3 -c \
    'import json,sys;d=json.load(sys.stdin);print(d.get("private"),d.get("default_branch"),d.get("size"))' 2>/dev/null)
  set -- $info; priv="${1:-}"; defbr="${2:-main}"
  ok "$OWNER/$REPO already exists (private: ${priv}, default branch: ${defbr})"
  # GitHub Pages needs a public repo on a free plan. A private one is why the
  # site would 404 later with everything else apparently correct.
  if [ "$priv" = "True" ]; then
    say ""
    say "  ${ylw}It is private.${off} GitHub Pages will not serve a private repo on a free plan."
    read -r -p "  Make it public now? The password gate is what keeps the site private. [y/N] " mk
    if [[ "${mk:-}" =~ ^[Yy] ]]; then
      gh PATCH "/repos/$OWNER/$REPO" '{"private":false}' >/dev/null
      still=$(gh GET "/repos/$OWNER/$REPO" | /usr/bin/python3 -c 'import json,sys;print(json.load(sys.stdin).get("private"))' 2>/dev/null)
      [ "$still" = "False" ] && ok "now public" || die "GitHub would not make it public. Do it at https://github.com/$OWNER/$REPO/settings (bottom of the page)."
    else
      die "Pages cannot serve a private repo on a free plan. Nothing else to do until that changes."
    fi
  fi
else
  die "GitHub returned $code when asked about $OWNER/$REPO"
fi

# --- 3. commit and push ----------------------------------------------
[ -d .git ] || { git init -q -b main; ok "started a git repository"; }
git symbolic-ref -q HEAD >/dev/null || git checkout -q -b main
[ "$(git branch --show-current)" = "main" ] || git branch -M main
git config user.name  >/dev/null 2>&1 || git config user.name  "Nicholas Sinn"
git config user.email >/dev/null 2>&1 || git config user.email "hello@supportbadgers.org"

staged=$(git status --porcelain | wc -l | tr -d ' ')
if [ "$staged" != "0" ]; then
  git add -A
  n=$(git diff --cached --name-only | wc -l | tr -d ' ')
  git commit -q -m "site update" && ok "committed $n changed file(s)"
else
  ok "nothing new to commit"
fi
git rev-parse HEAD >/dev/null 2>&1 || die "there are no commits yet and one could not be made"

# The token goes on the command line for this one push and is never written
# into .git/config, so it cannot end up anywhere it should not be.
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/$OWNER/$REPO.git"
say ""; say "  pushing ..."
if git push -q "https://$user:$TOKEN@github.com/$OWNER/$REPO.git" main 2>/tmp/fobs_push_err; then
  ok "pushed to main ($(git rev-parse --short HEAD))"
else
  err=$(cat /tmp/fobs_push_err)
  case "$err" in
    *"non-fast-forward"*|*"fetch first"*|*"rejected"*|*"unrelated"*)
      # Almost always this: the repository was created on github.com with
      # "Add a README" ticked, so it has one commit of its own and your folder
      # has one of its own, and neither descends from the other. Nothing is
      # wrong and nothing is lost — they just have to be joined up.
      say ""
      say "  ${ylw}GitHub has a commit your folder does not.${off}"
      git fetch -q "https://$user:$TOKEN@github.com/$OWNER/$REPO.git" main 2>/dev/null || \
        die "could not read what is on GitHub. Check your connection and run this again."
      remote_n=$(git rev-list --count FETCH_HEAD 2>/dev/null || echo 0)
      remote_files=$(git ls-tree -r --name-only FETCH_HEAD 2>/dev/null | head -10 | tr '\n' ' ')
      say "  It has ${bold}${remote_n}${off} commit(s) holding: ${remote_files:-nothing}"
      say ""
      say "  I can join them: keep both commits, and where a file exists on both"
      say "  sides, ${bold}your site's version wins${off}. Nothing is deleted and nothing"
      say "  is force-pushed."
      read -r -p "  Join them? [y/N] " jn
      [[ "${jn:-}" =~ ^[Yy] ]] || die "left alone. Nothing on GitHub or in your folder changed."
      if git merge -q --allow-unrelated-histories -X ours FETCH_HEAD \
           -m "join the repository's initial commit with the site" 2>/tmp/fobs_merge_err; then
        ok "joined ($(git rev-parse --short HEAD))"
      else
        die "the join did not go cleanly: $(head -3 /tmp/fobs_merge_err). Nothing was pushed. Send me that line."
      fi
      git push -q "https://$user:$TOKEN@github.com/$OWNER/$REPO.git" main \
        || die "the push still failed after joining. Send me this whole screen."
      ok "pushed to main ($(git rev-parse --short HEAD))" ;;
    *) die "the push failed: $(echo "$err" | head -3)" ;;
  esac
fi

# --- 4. Pages + custom domain ----------------------------------------
pcode=$(ghcode GET "/repos/$OWNER/$REPO/pages")
if [ "$pcode" = "404" ]; then
  out=$(gh POST "/repos/$OWNER/$REPO/pages" '{"source":{"branch":"main","path":"/"}}')
  echo "$out" | grep -q '"url"' || die "could not turn on GitHub Pages. GitHub said: $(echo "$out" | head -c 300)"
  ok "turned on GitHub Pages (main, root)"
else
  ok "GitHub Pages already on"
fi
gh PUT "/repos/$OWNER/$REPO/pages" "{\"cname\":\"$DOMAIN\",\"source\":{\"branch\":\"main\",\"path\":\"/\"}}" >/dev/null
ok "custom domain set to $DOMAIN"

# --- 5. the certificate, then HTTPS ----------------------------------
say ""; say "  waiting for GitHub to issue the certificate (up to 5 minutes) ..."
https_on="no"
for i in $(seq 1 30); do
  st=$(gh GET "/repos/$OWNER/$REPO/pages" | /usr/bin/python3 -c \
    'import json,sys;d=json.load(sys.stdin);c=d.get("https_certificate") or {};print(c.get("state","none"),d.get("https_enforced"))' 2>/dev/null)
  set -- $st
  if [ "${1:-}" = "approved" ]; then
    if [ "${2:-}" != "True" ]; then
      gh PUT "/repos/$OWNER/$REPO/pages" '{"https_enforced":true}' >/dev/null
    fi
    https_on="yes"; ok "certificate issued, Enforce HTTPS on"; break
  fi
  sleep 10
done
[ "$https_on" = "yes" ] || warn "the certificate is still being issued — that is normal and it is GitHub's to finish. Run this again in ten minutes and it will pick up from here."

# --- 6. read the live site back --------------------------------------
# A deploy that says "ready" has said nothing about whether the right thing
# shipped. This asks the actual address and reports what came back.
say ""; say "  checking the live site ..."
sleep 5
for i in $(seq 1 12); do
  body=$(curl -sS -m 20 "https://$DOMAIN/" 2>/dev/null || true)
  if printf '%s' "$body" | grep -q "not public yet"; then
    ok "https://$DOMAIN is live and showing the password screen"; break
  elif printf '%s' "$body" | grep -q "Friends of Badger Supports"; then
    ok "https://$DOMAIN is live (no password screen — the gate is off)"; break
  elif printf '%s' "$body" | grep -qi "There isn't a GitHub Pages site here"; then
    [ "$i" = "12" ] && warn "GitHub is still building. Give it a few minutes and reload https://$DOMAIN"
  fi
  sleep 10
done

printf "\n${bold}Done.${off}\n"
printf "  Site        https://%s\n" "$DOMAIN"
printf "  Repository  https://github.com/%s/%s\n" "$OWNER" "$REPO"
printf "  Password    the one in assets/gate.js\n\n"
printf "To publish a change later, use ${bold}update.command${off} in this folder.\n\n"
read -r -p "Press return to close. "
