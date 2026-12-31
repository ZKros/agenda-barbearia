/** "27999990000" → "(27) 99999-0000" */
export function formatarTelefone(digitos: string): string {
  const d = digitos.replace(/\D/g, '');
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return digitos;
}

/** Link para abrir conversa no WhatsApp (números do Brasil). */
export function linkWhatsApp(digitos: string, mensagem?: string): string {
  const url = `https://wa.me/55${digitos.replace(/\D/g, '')}`;
  return mensagem ? `${url}?text=${encodeURIComponent(mensagem)}` : url;
}
