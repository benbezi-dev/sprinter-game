#!/bin/bash
# Verse les consignes de l'auteur dans le contexte des sessions Claude Code sur
# le web, qui ne lisent pas ~/.claude/CLAUDE.md. En local ce fichier les donne
# deja : on ne les repete pas (un CLAUDE.md a la racine serait lu deux fois).
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cat "$CLAUDE_PROJECT_DIR/.claude/consignes-auteur.md"
# TRAVAIL LAISSE EN PLAN par une session precedente, sur n'importe quelle branche
# claude/* : chaque A-REPRENDRE.md est verse dans le contexte, avec sa branche.
# La session demarre souvent sur main ; c'est ici qu'elle apprend ou reprendre.
cd "$CLAUDE_PROJECT_DIR" || exit 0
timeout 20 git fetch -q origin '+refs/heads/claude/*:refs/remotes/origin/claude/*' 2>/dev/null
for ref in $(git for-each-ref --format='%(refname:short)' refs/remotes/origin/claude/ 2>/dev/null); do
  if git cat-file -e "$ref:A-REPRENDRE.md" 2>/dev/null; then
    printf '\n\n# TRAVAIL A REPRENDRE — branche %s (A-REPRENDRE.md)\n' "${ref#origin/}"
    printf 'Avant toute autre chose : `git checkout %s`, lire la note, reprendre.\n\n' "${ref#origin/}"
    git show "$ref:A-REPRENDRE.md"
  fi
done
