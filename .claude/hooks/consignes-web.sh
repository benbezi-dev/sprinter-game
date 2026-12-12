#!/bin/bash
# Verse les consignes de l'auteur dans le contexte des sessions Claude Code sur
# le web, qui ne lisent pas ~/.claude/CLAUDE.md. En local ce fichier les donne
# deja : on ne les repete pas (un CLAUDE.md a la racine serait lu deux fois).
[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0
cat "$CLAUDE_PROJECT_DIR/.claude/consignes-auteur.md"
# Travail laisse en plan par une session precedente (A-REPRENDRE.md a la racine).
if [ -f "$CLAUDE_PROJECT_DIR/A-REPRENDRE.md" ]; then
  printf '\n\n# TRAVAIL A REPRENDRE (A-REPRENDRE.md) — commencer par la\n\n'
  cat "$CLAUDE_PROJECT_DIR/A-REPRENDRE.md"
fi
