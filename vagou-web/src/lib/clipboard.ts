/**
 * Copia um texto para a área de transferência. Devolve se deu certo.
 *
 * `navigator.clipboard` só existe em HTTPS (ou localhost). Fora disso (ex.: a PoC servida
 * por IP em HTTP) usa o método antigo, um campo escondido com `execCommand('copy')`.
 */
export async function copyText(text: string): Promise<boolean> {
  if (globalThis.isSecureContext && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Permissão negada: tenta o método antigo.
    }
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
  }
}
