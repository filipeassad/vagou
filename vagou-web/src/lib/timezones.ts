/** Fusos do Brasil, do mais usado ao menos usado (nomes IANA, como a API aceita). */
export const BRAZIL_TIMEZONES = [
  ['America/Sao_Paulo', 'Brasília (SP, RJ, MG, Sul, GO, DF...)'],
  ['America/Campo_Grande', 'Mato Grosso do Sul'],
  ['America/Cuiaba', 'Mato Grosso'],
  ['America/Manaus', 'Amazonas'],
  ['America/Bahia', 'Bahia'],
  ['America/Fortaleza', 'Ceará, RN, PB, PI, MA'],
  ['America/Recife', 'Pernambuco'],
  ['America/Maceio', 'Alagoas e Sergipe'],
  ['America/Belem', 'Pará (leste) e Amapá'],
  ['America/Santarem', 'Pará (oeste)'],
  ['America/Araguaina', 'Tocantins'],
  ['America/Porto_Velho', 'Rondônia'],
  ['America/Boa_Vista', 'Roraima'],
  ['America/Rio_Branco', 'Acre'],
  ['America/Noronha', 'Fernando de Noronha'],
] as const;

/** Opções para a lista de fusos; o fuso atual entra no topo se não for do Brasil. */
export function timezoneOptions(current?: string) {
  const options = BRAZIL_TIMEZONES.map(([value, label]) => ({ value, label: `${label}` }));
  if (current && !options.some((o) => o.value === current)) {
    return [{ value: current, label: current }, ...options];
  }
  return options;
}
