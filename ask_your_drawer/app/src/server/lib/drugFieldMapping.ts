import type { ProductForm } from '../../shared/api.js';

/**
 * Riconoscimento per parola chiave: il testo arriva da fonti esterne in
 * italiano libero (es. "Sciroppo", "Compresse rivestite"), non da un enum.
 * Nessun match riconosciuto è preferibile a una forma sbagliata: l'utente la
 * sceglie lui dal form.
 */
const FORM_KEYWORDS: ReadonlyArray<readonly [RegExp, ProductForm]> = [
  [/scirop/i, 'syrup'],
  [/compress/i, 'tablet'],
  [/capsul/i, 'capsule'],
  [/crema/i, 'cream'],
  [/spray/i, 'spray'],
  [/gocc/i, 'drops'],
  [/iniet/i, 'injection'],
];

export function mapPharmaceuticalForm(formText: string | undefined): ProductForm | undefined {
  if (formText === undefined) return undefined;
  const match = FORM_KEYWORDS.find(([pattern]) => pattern.test(formText));
  return match?.[1];
}

/**
 * Il dosaggio non è un campo strutturato nei record italiani di Medifontis:
 * è annegato nel nome commerciale (es. "TACHIPIRINA 500 MG COMPRESSE" o
 * "TACHIPIRINA 125 MG/5ML SCIROPPO"). Si estrae solo se il pattern
 * numero+unità compare esattamente una volta: con zero o più occorrenze è
 * ambiguo, meglio ometterlo che sbagliarlo (stessa logica di mapPharmaceuticalForm).
 */
const STRENGTH_PATTERN = /\d+(?:[.,]\d+)?\s?(?:mg|mcg|g|ml|UI)(?:\s*\/\s*\d+(?:[.,]\d+)?\s?ml)?/gi;

export function extractStrength(name: string): string | undefined {
  const matches = name.match(STRENGTH_PATTERN);
  if (matches === null || matches.length !== 1) return undefined;
  return matches[0].trim();
}
