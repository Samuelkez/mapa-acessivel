/**
 * cliente.js — cria a conexão com o Supabase.
 *
 * A biblioteca agora é carregada de `vendor/supabase.js` (script local, no
 * <head> do index.html), que expõe o objeto global `supabase`. Isso evita
 * depender de CDN — bloqueadores como o Brave Shields derrubam scripts de
 * terceiros e deixariam a aplicação sem carregar.
 */
import { CONFIG, CONFIGURADO } from './config.js';

const biblioteca = window.supabase;

/** Cliente do Supabase (ou null enquanto as chaves não forem preenchidas). */
export const supabase = CONFIGURADO && biblioteca
  ? biblioteca.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY)
  : null;

export { CONFIGURADO };

/** A biblioteca local do Supabase realmente carregou? */
export const BIBLIOTECA_OK = Boolean(biblioteca);

/**
 * Garante que o sistema está configurado antes de qualquer consulta.
 * Lança um erro amigável que as telas sabem exibir.
 */
export function exigirConfiguracao() {
  if (!BIBLIOTECA_OK) {
    throw new Error(
      'A biblioteca do Supabase não carregou. Verifique se a pasta "vendor" foi enviada junto com o site.'
    );
  }
  if (!CONFIGURADO) {
    throw new Error(
      'Sistema ainda não configurado: abra o arquivo js/config.js e cole a URL e a chave "anon" do seu projeto Supabase.'
    );
  }
}
