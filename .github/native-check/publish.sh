#!/bin/bash
# publish.sh <name> <folder>: puts the folder in the shots branch as <run number>/<name>. The branch has one
# commit only, made again each time, with the last few runs, so the pictures don't pile up in the repository.
set -u
name="$1"
from="$2"
url="https://x-access-token:$TOKEN@github.com/$GITHUB_REPOSITORY.git"
work="$(mktemp -d)"
cd "$work" || exit 1
git init -q
git config user.name native-check
git config user.email native-check@localhost

# Two jobs can finish together: the one that loses the race takes the new state and tries again.
for try in 1 2 3 4 5 6; do
  old=""
  rm -rf ./*
  if git fetch -q --depth 1 "$url" "$SHOTS_BRANCH" 2>/dev/null; then
    old="$(git rev-parse FETCH_HEAD)"
    git archive "$old" | tar -x
  fi
  mkdir -p "$GITHUB_RUN_NUMBER/$name"
  cp -R "$from"/. "$GITHUB_RUN_NUMBER/$name/"
  echo "$GITHUB_SHA" > "$GITHUB_RUN_NUMBER/commit.txt"
  ls -d [0-9]* | sort -rn | tail -n +$((KEEP_RUNS + 1)) | xargs rm -rf
  git add -A .
  commit="$(git commit-tree "$(git write-tree)" -m "Native check $GITHUB_RUN_NUMBER")"
  git push -q --force-with-lease="refs/heads/$SHOTS_BRANCH:$old" "$url" "$commit:refs/heads/$SHOTS_BRANCH" && exit 0
  sleep $((try * 3))
done
echo "::warning::The results could not be saved in $SHOTS_BRANCH."
