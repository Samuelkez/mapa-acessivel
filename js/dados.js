/**
 * dados.js — todas as consultas ao banco ficam reunidas aqui.
 *
 * Vantagem didática: se um dia o banco mudar, você mexe só neste arquivo,
 * e não em cada tela.
 */
import { supabase } from './cliente.js';
import { idUsuario } from './sessao.js';
import { CONFIG } from './config.js';

/** Remove caracteres que quebram a sintaxe de busca do PostgREST. */
function limparBusca(texto) {
  return String(texto ?? '').replace(/[,()%*]/g, ' ').trim();
}

/* ---------------------------------------------------------------- consultas */

export async function listarCategorias() {
  const { data, error } = await supabase
    .from('categorias')
    .select('id, slug, nome, tipo, icone, cor, ordem')
    .eq('ativo', true)
    .order('ordem');
  if (error) throw error;
  return data ?? [];
}

/**
 * Lista ocorrências aplicando os filtros da tela.
 * @param {{busca?:string, categorias?:string[], status?:string[], apenasNaoResolvidas?:boolean, autorId?:string}} filtros
 */
export async function listarOcorrencias(filtros = {}) {
  let consulta = supabase
    .from('vw_ocorrencias')
    .select('*')
    .order('criado_em', { ascending: false })
    .limit(filtros.limite ?? 200);

  if (filtros.busca) {
    const termo = limparBusca(filtros.busca);
    if (termo) {
      consulta = consulta.or(
        `titulo.ilike.%${termo}%,descricao.ilike.%${termo}%,referencia.ilike.%${termo}%`
      );
    }
  }
  if (filtros.categorias?.length) consulta = consulta.in('categoria_slug', filtros.categorias);
  if (filtros.status?.length) consulta = consulta.in('status', filtros.status);
  if (filtros.apenasNaoResolvidas) consulta = consulta.neq('status', 'resolvido');
  if (filtros.autorId) consulta = consulta.eq('autor_id', filtros.autorId);

  const { data, error } = await consulta;
  if (error) throw error;
  return data ?? [];
}

export async function obterOcorrencia(id) {
  const { data, error } = await supabase
    .from('vw_ocorrencias')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function listarComentarios(ocorrenciaId) {
  const { data, error } = await supabase
    .from('comentarios')
    .select('id, texto, oculto, criado_em, autor_id, perfis ( nome )')
    .eq('ocorrencia_id', ocorrenciaId)
    .order('criado_em');
  if (error) throw error;
  return (data ?? []).map((c) => ({
    ...c,
    autor_nome: c.perfis?.nome ?? 'Usuário'
  }));
}

export async function listarHistorico(ocorrenciaId) {
  const { data, error } = await supabase
    .from('historico_status')
    .select('id, de, para, criado_em, perfis ( nome )')
    .eq('ocorrencia_id', ocorrenciaId)
    .order('criado_em');
  if (error) throw error;
  return (data ?? []).map((h) => ({ ...h, autor_nome: h.perfis?.nome ?? 'Sistema' }));
}

export async function listarMinhasOcorrencias() {
  const id = idUsuario();
  if (!id) return [];
  return listarOcorrencias({ autorId: id, limite: 50 });
}

/** Contagem por status para os cartões do painel. */
export async function contarPorStatus() {
  const { data, error } = await supabase.from('ocorrencias').select('status').limit(2000);
  if (error) throw error;
  const contagem = { pendente: 0, em_analise: 0, em_andamento: 0, resolvido: 0, cancelado: 0, total: 0 };
  for (const linha of data ?? []) {
    contagem[linha.status] = (contagem[linha.status] ?? 0) + 1;
    contagem.total += 1;
  }
  return contagem;
}

/* ------------------------------------------------------------------- escrita */

/**
 * Envia a foto para o Storage e devolve o endereço público.
 * O caminho começa com o id do usuário: é o que a política de segurança exige.
 */
async function enviarFoto(arquivo) {
  const id = idUsuario();
  if (!id) throw new Error('É preciso estar logado para enviar foto.');

  const extensao = (arquivo.name.split('.').pop() || 'jpg').toLowerCase();
  const caminho = `${id}/${crypto.randomUUID()}.${extensao}`;

  const { error } = await supabase.storage
    .from('fotos')
    .upload(caminho, arquivo, { cacheControl: '3600', upsert: false, contentType: arquivo.type });
  if (error) throw error;

  const { data } = supabase.storage.from('fotos').getPublicUrl(caminho);
  return data.publicUrl;
}

export async function criarOcorrencia(dados, arquivo) {
  const id = idUsuario();
  if (!id) throw new Error('É preciso estar logado para cadastrar.');

  let fotoUrl = null;
  let erroFoto = null;

  if (arquivo) {
    try {
      fotoUrl = await enviarFoto(arquivo);
    } catch (erro) {
      // A ocorrência é salva mesmo sem foto (regra RN11).
      erroFoto = erro;
    }
  }

  const { data, error } = await supabase
    .from('ocorrencias')
    .insert({
      titulo: dados.titulo,
      categoria_id: Number(dados.categoria_id),
      descricao: dados.descricao,
      referencia: dados.referencia,
      latitude: dados.latitude,
      longitude: dados.longitude,
      publico: dados.publico ?? [],
      foto_url: fotoUrl,
      autor_id: id
    })
    .select('id')
    .single();

  if (error) throw error;
  return { id: data.id, erroFoto };
}

/**
 * Atualiza uma ocorrência do próprio autor (enquanto estiver pendente).
 * @param {string} id
 * @param {object} dados campos já validados pela tela
 * @param {File|null} arquivo nova foto (null mantém a atual)
 */
export async function atualizarOcorrencia(id, dados, arquivo) {
  let fotoUrl = dados.foto_url ?? null;
  let erroFoto = null;

  if (arquivo) {
    try {
      fotoUrl = await enviarFoto(arquivo);
    } catch (erro) {
      erroFoto = erro;
    }
  }

  const { error } = await supabase
    .from('ocorrencias')
    .update({
      titulo: dados.titulo,
      categoria_id: Number(dados.categoria_id),
      descricao: dados.descricao,
      referencia: dados.referencia,
      latitude: dados.latitude,
      longitude: dados.longitude,
      publico: dados.publico ?? [],
      foto_url: fotoUrl
    })
    .eq('id', id);

  if (error) throw error;
  return { erroFoto };
}

/** Remove a ocorrência e, se possível, a foto correspondente no Storage. */
export async function excluirOcorrencia(id, fotoUrl) {
  const { error } = await supabase.from('ocorrencias').delete().eq('id', id);
  if (error) throw error;
  if (fotoUrl) await removerFoto(fotoUrl);
}

/** Apaga o arquivo do Storage a partir da URL pública (falha em silêncio). */
async function removerFoto(url) {
  const marca = '/fotos/';
  const posicao = String(url).indexOf(marca);
  if (posicao === -1) return;

  const caminho = decodeURIComponent(String(url).slice(posicao + marca.length).split('?')[0]);
  const { error } = await supabase.storage.from('fotos').remove([caminho]);
  if (error) console.warn('Não foi possível remover a foto do Storage:', error.message);
}

export async function jaApoiou(ocorrenciaId) {
  const id = idUsuario();
  if (!id) return false;
  const { data, error } = await supabase
    .from('apoios')
    .select('ocorrencia_id')
    .eq('ocorrencia_id', ocorrenciaId)
    .eq('usuario_id', id)
    .maybeSingle();
  if (error) return false;
  return Boolean(data);
}

export async function apoiar(ocorrenciaId) {
  const { error } = await supabase
    .from('apoios')
    .insert({ ocorrencia_id: ocorrenciaId, usuario_id: idUsuario() });
  if (error) throw error;
}

export async function retirarApoio(ocorrenciaId) {
  const { error } = await supabase
    .from('apoios')
    .delete()
    .eq('ocorrencia_id', ocorrenciaId)
    .eq('usuario_id', idUsuario());
  if (error) throw error;
}

export async function comentar(ocorrenciaId, texto) {
  const { error } = await supabase
    .from('comentarios')
    .insert({ ocorrencia_id: ocorrenciaId, autor_id: idUsuario(), texto });
  if (error) throw error;
}

export async function alterarStatus(ocorrenciaId, novoStatus) {
  const { error } = await supabase
    .from('ocorrencias')
    .update({ status: novoStatus })
    .eq('id', ocorrenciaId);
  if (error) throw error;
}

export async function denunciar(ocorrenciaId, motivo, detalhe) {
  const { error } = await supabase.from('denuncias').insert({
    ocorrencia_id: ocorrenciaId,
    denunciante_id: idUsuario(),
    motivo,
    detalhe: detalhe || null
  });
  if (error) {
    if (String(error.message).includes('duplicate key')) {
      throw new Error('Você já denunciou esta ocorrência.');
    }
    throw error;
  }
}

export async function atualizarPerfil(nome) {
  const { error } = await supabase.from('perfis').update({ nome }).eq('id', idUsuario());
  if (error) throw error;
}

/* --------------------------------------------------------------------- rotas */

/**
 * Chama o serviço público OSRM e devolve traçado + instruções.
 * @param {{lat:number,lng:number}} origem
 * @param {{lat:number,lng:number}} destino
 */
export async function calcularRota(origem, destino) {
  const url =
    `${CONFIG.OSRM}/route/v1/driving/` +
    `${origem.lng},${origem.lat};${destino.lng},${destino.lat}` +
    `?overview=full&geometries=geojson&steps=true`;

  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error('O serviço de rotas não respondeu. Tente novamente.');

  const dados = await resposta.json();
  if (dados.code !== 'Ok' || !dados.routes?.length) {
    throw new Error('Não foi possível calcular uma rota entre esses pontos.');
  }

  const rota = dados.routes[0];
  return {
    distanciaKm: rota.distance / 1000,
    duracaoMin: rota.duration / 60,
    coordenadas: rota.geometry.coordinates, // [ [lon, lat], ... ]
    passos: rota.legs.flatMap((perna) => perna.steps ?? [])
  };
}
