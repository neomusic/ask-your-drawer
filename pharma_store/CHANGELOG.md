# Changelog

## 0.1.0

Prima versione.

- Interfaccia React servita tramite ingress di Home Assistant.
- Database SQLite persistente in `/data` con migrazioni applicate all'avvio.
- Anagrafica prodotti con lotti, quantità e date di scadenza.
- Scheda avvisi per scorte basse e lotti in scadenza.
- Opzioni add-on: `log_level`, `expiry_warning_days`, `low_stock_threshold`.
