import type { IncomingHttpHeaders } from 'node:http';

/**
 * Helper per gli header che il Supervisor inietta quando serve l'add-on
 * tramite ingress.
 */

export interface IngressUser {
  id: string | null;
  username: string | null;
  displayName: string | null;
}

function header(headers: IncomingHttpHeaders, name: string): string | null {
  const value = headers[name];
  if (typeof value === 'string') return value === '' ? null : value;
  if (Array.isArray(value) && value.length > 0) return value[0] ?? null;
  return null;
}

/** Normalizza gli indirizzi IPv4 mappati su IPv6 (`::ffff:172.30.32.2`). */
export function normalizeIp(ip: string | undefined): string {
  if (!ip) return '';
  return ip.startsWith('::ffff:') ? ip.slice('::ffff:'.length) : ip;
}

/**
 * Path sotto cui il Supervisor sta pubblicando l'add-on, normalizzato con lo
 * slash finale perché finisce in `<base href>`. Fuori da ingress (sviluppo)
 * vale `/`.
 */
export function ingressBaseHref(headers: IncomingHttpHeaders): string {
  const path = header(headers, 'x-ingress-path');
  if (path === null) return '/';
  return path.endsWith('/') ? path : `${path}/`;
}

/** Utente Home Assistant che sta guardando la pagina, se dichiarato. */
export function ingressUser(headers: IncomingHttpHeaders): IngressUser {
  return {
    id: header(headers, 'x-remote-user-id'),
    username: header(headers, 'x-remote-user-name'),
    displayName: header(headers, 'x-remote-user-display-name'),
  };
}
