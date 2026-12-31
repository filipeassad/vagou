/** Fuso padrão dos condomínios (restrições técnicas da constituição). */
export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';

/**
 * Data e hora em português, no fuso do condomínio (W10). A API manda sempre UTC (ISO 8601);
 * a conversão acontece só aqui, na exibição. Ex.: "30/11/2026, 14:05".
 */
export function formatDateTime(iso: string, timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** Só a data, no fuso do condomínio. Ex.: "30/11/2026". */
export function formatDate(iso: string, timeZone: string = DEFAULT_TIMEZONE): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}
