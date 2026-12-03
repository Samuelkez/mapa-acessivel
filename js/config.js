/**
 * config.js — o ÚNICO arquivo que você precisa editar para conectar o sistema.
 *
 * Onde encontrar os valores:
 *   Supabase > seu projeto > Settings (engrenagem) > API
 *     • "Project URL"      → copie para SUPABASE_URL
 *     • "anon public" key  → copie para SUPABASE_ANON_KEY
 *
 * A chave "anon" é pública e pode ficar no front-end: quem protege os dados
 * são as políticas de RLS criadas no arquivo sql/schema.sql.
 * NUNCA coloque aqui a chave "service_role".
 */
/** Identificação da versão publicada. Ajuda a saber se o navegador está com
 *  o código novo ou com uma cópia antiga em cache. */
export const VERSAO = '03/12/2026 · marcadores A/B';

export const CONFIG = {
  SUPABASE_URL: 'https://siobthbxrkugnkqxnuci.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_RyqY2sfsNfnqFZhDFFtKWw_6v9cMxkb',

  // Centro inicial do mapa: Boqueirão do Piauí – PI (dado do OpenStreetMap)
  CENTRO: { lat: -4.4850148, lng: -42.1095161, zoom: 15 },
  CIDADE: 'Boqueirão do Piauí – PI',

  // Serviço público de cálculo de rotas (gratuito, sem chave)
  OSRM: 'https://router.project-osrm.org',

  // Raio (em metros) usado para achar barreiras perto do trajeto
  RAIO_PERCURSO_METROS: 50,

  // Se o GPS do aparelho não responder, estimar a cidade pelo endereço IP?
  // É uma aproximação (acerta a cidade, não a rua) feita pelo serviço ipwho.is.
  // Coloque false se a orientação pedir para não consultar serviços externos.
  LOCALIZACAO_POR_IP: true,

  // Quantas ocorrências a lista carrega de uma vez
  LIMITE_LISTA: 200
};

/** O sistema já foi configurado com as chaves do Supabase? */
export const CONFIGURADO =
  !CONFIG.SUPABASE_URL.startsWith('COLE_AQUI') &&
  !CONFIG.SUPABASE_ANON_KEY.startsWith('COLE_AQUI');
