# Ask Your Drawer

Anagrafica prodotti con gestione di lotti, scorte e scadenze, con interfaccia
integrata nella barra laterale di Home Assistant.

- Interfaccia React servita tramite **ingress**: nessuna porta esposta, nessun
  login aggiuntivo.
- Database **SQLite** in `/data`, quindi persistente tra riavvii e
  aggiornamenti dell'add-on.
- Scheda **Avvisi** con i prodotti sotto soglia e i lotti in scadenza.

## Installazione

1. Aggiungi il repository all'Add-on Store (⋮ → Repositories).
2. Installa **Ask Your Drawer** e avvialo.
3. Apri l'interfaccia dalla barra laterale.

Le opzioni e il funzionamento sono descritti in [DOCS.md](DOCS.md).
