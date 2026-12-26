#!/usr/bin/with-contenv bashio
# shellcheck shell=bash
#
# Entrypoint dell'add-on. Traduce le opzioni di Home Assistant in variabili
# d'ambiente e avvia il server Node.
set -e

export LOG_LEVEL="$(bashio::config 'log_level')"
export EXPIRY_WARNING_DAYS="$(bashio::config 'expiry_warning_days')"
export LOW_STOCK_THRESHOLD="$(bashio::config 'low_stock_threshold')"
export MEDIFONTIS_API_KEY="$(bashio::config 'medifontis_api_key')"

# /data è la cartella persistente montata dal Supervisor: ci vive il database.
export DATA_DIR="/data"

# Porta dichiarata come `ingress_port` in config.yaml.
export PORT="8099"

# In produzione accetta connessioni solo dal proxy ingress del Supervisor.
export INGRESS_ONLY="true"

bashio::log.info "Avvio Ask Your Drawer (log_level=${LOG_LEVEL})"

cd /app
exec node dist/server/index.js