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

DIAGNOSE="no"; [ "${1:-}" = "--diagnose" ] && DIAGNOSE="yes"
printf "\n${bold}%s %s${off}\n\n" "$([ $DIAGNOSE = yes ] && echo 'Diagnosing' || echo 'Publishing')" "$DOMAIN"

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

if [ "$DIAGNOSE" = "yes" ]; then
  say ""; say "${bold}Repository${off}"
  gh GET "/repos/$OWNER/$REPO" | /usr/bin/python3 -c 'import json,sys
d=json.load(sys.stdin)
for k in ("full_name","private","default_branch","size","has_pages","created_at"):
    print(f"  {k:16} {d.get(k)}")' 2>/dev/null || say "  (repository not found)"
  say ""; say "${bold}Branches on GitHub${off}"
  git ls-remote --heads "https://$user:$TOKEN@github.com/$OWNER/$REPO.git" 2>&1 | sed "s|$TOKEN|<token>|g" | sed 's/^/  /' | head -10
  say ""; say "${bold}Your folder${off}"
  say "  commits        $(git rev-list --count HEAD 2>/dev/null || echo 0)"
  say "  branch         $(git branch --show-current 2>/dev/null)"
  say "  uncommitted    $(git status --porcelain 2>/dev/null | wc -l | tr -d ' ')"
  say "  last commit    $(git log -1 --format='%h %s' 2>/dev/null)"
  say ""; say "${bold}Pages${off}"
  gh GET "/repos/$OWNER/$REPO/pages" | /usr/bin/python3 -c 'import json,sys
d=json.load(sys.stdin)
c=d.get("https_certificate") or {}
for k,v in (("status",d.get("status")),("cname",d.get("cname")),("https_enforced",d.get("https_enforced")),("cert",c.get("state"))):
    print(f"  {k:16} {v}")' 2>/dev/null || say "  (Pages not turned on)"
  say ""; printf "Nothing was changed.\n\n"; read -r -p "Press return to close. "; exit 0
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
PUSHURL="https://$user:$TOKEN@github.com/$OWNER/$REPO.git"

# What refs does GitHub actually have? This is cheap, it answers the question
# directly, and it is the thing that was missing: the previous version guessed
# from the push error and then threw git's real message away with 2>/dev/null,
# so a failure to READ looked identical to a failure to MERGE.
lsr=$(git ls-remote --heads "$PUSHURL" 2>/tmp/fobs_ls_err)
lsrc=$?
if [ $lsrc -ne 0 ]; then
  say ""
  say "  ${red}Could not read the repository.${off} Git said:"
  sed 's/^/    /' /tmp/fobs_ls_err | sed "s|$TOKEN|<token>|g" | head -5
  die "that is a connection or permissions problem, not your files."
fi
nrefs=$(printf '%s' "$lsr" | grep -c . || true)
if [ "${nrefs:-0}" = "0" ]; then
  ok "GitHub has no branches yet — this is the first push"
else
  ok "GitHub has: $(printf '%s' "$lsr" | awk '{print $2}' | sed 's|refs/heads/||' | tr '\n' ' ')"
fi

push_now() { git push "$PUSHURL" main 2>/tmp/fobs_push_err; }

if push_now; then
  ok "pushed to main ($(git rev-parse --short HEAD))"
else
  err=$(sed "s|$TOKEN|<token>|g" /tmp/fobs_push_err)
  say ""
  say "  ${ylw}The push was refused.${off} Git said:"
  printf '%s\n' "$err" | grep -v '^remote: *$' | sed 's/^/    /' | head -8
  say ""

  case "$err" in
    *"non-fast-forward"*|*"fetch first"*|*"Updates were rejected"*|*"unrelated"*)
      # The repository was created on github.com with "Add a README" ticked, so
      # it has a commit of its own and your folder has one of its own, and
      # neither descends from the other. Nothing is wrong; they have to be joined.
      say "  Reading what GitHub has ..."
      if ! git fetch "$PUSHURL" 'refs/heads/*:refs/remotes/gh/*' 2>/tmp/fobs_fetch_err; then
        say "  ${red}Could not fetch.${off} Git said:"
        sed "s|$TOKEN|<token>|g" /tmp/fobs_fetch_err | sed 's/^/    /' | head -5
        die "send me those lines."
      fi
      theirs=$(git rev-parse -q --verify refs/remotes/gh/main || git rev-parse -q --verify refs/remotes/gh/master || true)
      [ -n "$theirs" ] || die "GitHub reported branches but none could be read. Send me this screen."
      say "  It has ${bold}$(git rev-list --count "$theirs")${off} commit(s): $(git log -1 --format=%s "$theirs")"
      say "  holding: $(git ls-tree -r --name-only "$theirs" | head -8 | tr '\n' ' ')"
      say ""
      say "  I can join them: both commits kept, and where a file exists on both"
      say "  sides ${bold}your site's version wins${off}. Nothing deleted, nothing forced."
      read -r -p "  Join them? [y/N] " jn
      [[ "${jn:-}" =~ ^[Yy] ]] || die "left alone. Nothing on GitHub or in your folder changed."
      if git merge --allow-unrelated-histories -X ours "$theirs" \
           -m "join the repository's initial commit with the site" >/tmp/fobs_merge_out 2>&1; then
        ok "joined ($(git rev-parse --short HEAD))"
      else
        sed 's/^/    /' /tmp/fobs_merge_out | head -6
        die "the join did not go cleanly. Nothing was pushed. Send me those lines."
      fi
      if push_now; then ok "pushed to main ($(git rev-parse --short HEAD))"
      else
        sed "s|$TOKEN|<token>|g" /tmp/fobs_push_err | sed 's/^/    /' | head -6
        die "still refused after joining. Send me this whole screen."
      fi ;;
    *"Permission"*|*"403"*|*"denied"*)
      die "the token cannot write to this repository. Make a new one with the whole 'repo' box ticked at https://github.com/settings/tokens/new — then delete the old one from your Keychain by running:  security delete-generic-password -a $OWNER -s fobsweb-publish" ;;
    *"protected"*)
      die "main is a protected branch. Turn protection off at https://github.com/$OWNER/$REPO/settings/branches and run this again." ;;
    *)
      die "send me the lines above — that is git's own wording and it names the cause." ;;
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
