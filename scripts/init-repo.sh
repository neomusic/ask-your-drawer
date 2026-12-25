#!/usr/bin/env bash
# Sostituisce il placeholder YOUR_GITHUB_USERNAME con il tuo utente/organizzazione
# GitHub in tutti i file del repository.
#
#   ./scripts/init-repo.sh mio-utente-github
#
set -euo pipefail

OWNER="${1:-}"
if [ -z "$OWNER" ]; then
  echo "Uso: $0 <github-owner>" >&2
  echo "Esempio: $0 giuseppearemare" >&2
  exit 1
fi

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

# .github è escluso di proposito: i workflow non hanno bisogno dell'owner
# (usano github.repository_owner), e ci.yml contiene la stringa
# YOUR_GITHUB_USERNAME dentro il controllo che verifica che il placeholder sia
# stato sostituito. Riscriverla disattiverebbe silenziosamente quel controllo.
FILES=$(grep -rl 'YOUR_GITHUB_USERNAME' . \
  --exclude-dir=node_modules \
  --exclude-dir=.git \
  --exclude-dir=.github \
  --exclude-dir=dist \
  --exclude="$(basename "${BASH_SOURCE[0]}")" || true)

if [ -z "$FILES" ]; then
  echo "Nessun placeholder trovato: il repository è già configurato."
  exit 0
fi

echo "$FILES" | while IFS= read -r file; do
  # -i '' è la sintassi BSD/macOS; su GNU sed serve -i senza argomento.
  if sed --version >/dev/null 2>&1; then
    sed -i "s|YOUR_GITHUB_USERNAME|${OWNER}|g" "$file"
  else
    sed -i '' "s|YOUR_GITHUB_USERNAME|${OWNER}|g" "$file"
  fi
  echo "  aggiornato $file"
done

echo
echo "Fatto. Owner impostato a '${OWNER}'."
echo "Verifica con: grep -rn 'ghcr.io' ask_your_drawer/config.yaml"
