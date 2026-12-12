#!/bin/bash
# SAUVEGARDE AUTOMATIQUE DU TRAVAIL EN COURS (12/12/2026, l'auteur : « applique
# a tous les travaux en cours lorsque j'ai utilise 97 % de mes tokens »).
#
# Claude Code ne donne pas la consommation en cours de tour, et n'offre aucun
# declencheur a 97 %. On sauvegarde donc a CHAQUE fin de tour (Stop) et quand
# un tour s'arrete sur une erreur (StopFailure, limite atteinte comprise) : ou
# que la limite tombe, le dernier etat est sur GitHub, avec A-REPRENDRE.md.
#
# Seulement sur une branche claude/* (jamais main), seulement s'il y a des
# changements, et sans jamais bloquer le tour : toute erreur est avalee.
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0
branche=$(git symbolic-ref --short HEAD 2>/dev/null) || exit 0
case "$branche" in claude/*) ;; *) exit 0 ;; esac
[ -n "$(git status --porcelain 2>/dev/null)" ] || exit 0
git add -A >/dev/null 2>&1 || exit 0
git commit -q -m "Sauvegarde automatique du travail en cours" \
  -m "Faite par .claude/hooks/sauvegarde-auto.sh en fin de tour." >/dev/null 2>&1 || exit 0
timeout 40 git push -q -u origin "$branche" >/dev/null 2>&1 || true
exit 0
