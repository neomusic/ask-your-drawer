const dateFormatter = new Intl.DateTimeFormat('it-IT', { dateStyle: 'medium' });

export function formatDate(iso: string | null): string {
  if (iso === null || iso === '') return '—';
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime()) ? iso : dateFormatter.format(date);
}

/** Giorni da oggi alla data indicata: negativo se già passata. */
export function daysUntil(iso: string): number {
  const target = new Date(`${iso}T00:00:00`).getTime();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today.getTime()) / 86_400_000);
}

export function formatRelativeExpiry(iso: string): string {
  const days = daysUntil(iso);
  if (days < 0) return `scaduto da ${String(Math.abs(days))} g`;
  if (days === 0) return 'scade oggi';
  return `fra ${String(days)} g`;
}

/** Data di oggi in formato `YYYY-MM-DD`, per i valori iniziali dei form. */
export function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${String(now.getFullYear())}-${month}-${day}`;
}
