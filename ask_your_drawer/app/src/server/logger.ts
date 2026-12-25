/**
 * Logger minimale. Il Supervisor aggiunge già il timestamp a ogni riga, quindi
 * stampiamo solo livello e messaggio: nel log viewer di Home Assistant resta
 * leggibile, senza dipendenze aggiuntive.
 */

const LEVELS = ['trace', 'debug', 'info', 'warn', 'error', 'fatal'] as const;

export type LogLevel = (typeof LEVELS)[number];

/** Le opzioni di Home Assistant usano anche `notice` e `warning`. */
const ALIASES: Record<string, LogLevel> = {
  trace: 'trace',
  debug: 'debug',
  info: 'info',
  notice: 'info',
  warning: 'warn',
  warn: 'warn',
  error: 'error',
  fatal: 'fatal',
};

let threshold: number = LEVELS.indexOf('info');

export function setLogLevel(raw: string): LogLevel {
  const level = ALIASES[raw.trim().toLowerCase()] ?? 'info';
  threshold = LEVELS.indexOf(level);
  return level;
}

function write(level: LogLevel, message: string): void {
  if (LEVELS.indexOf(level) < threshold) return;
  const line = `[${level.toUpperCase()}] ${message}\n`;
  if (level === 'error' || level === 'fatal') {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}

export const log = {
  trace: (message: string) => write('trace', message),
  debug: (message: string) => write('debug', message),
  info: (message: string) => write('info', message),
  warn: (message: string) => write('warn', message),
  error: (message: string) => write('error', message),
  fatal: (message: string) => write('fatal', message),
};

export function describeError(error: unknown): string {
  if (error instanceof Error) return error.stack ?? error.message;
  return String(error);
}
