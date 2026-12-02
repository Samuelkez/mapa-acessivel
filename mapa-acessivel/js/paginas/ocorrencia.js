/**
 * ocorrencia.js — detalhe de uma ocorrência.
 * Concentra as ações colaborativas: apoiar, comentar, denunciar e (para
 * moderadores) alterar o status.
 */
import {
  obterOcorrencia, listarComentarios, listarHistorico,
  jaApoiou, apoiar, retirarApoio, comentar, alterarStatus, denunciar,
  excluirOcorrencia
} from '../dados.js';
import { criarMapa, grupoDePontos, desenharPontos } from '../mapa.js';
import { usuarioLogado, ehModerador, exigirLogin, idUsuario } from '../sessao.js';
import {
  escapar, chipStatus, dataCurta, dataHora, rotulosPublico,
  definirTitulo, aviso, mensagemErro, ROTULOS_STATUS
} from '../ui.js';

let mapaMini = null;

export async function montar(container, { params }) {
  const ocorrencia = await obterOcorrencia(params.id);

  if (!ocorrencia) {
    container.innerHTML = `
      <div class="container container--estreito">
        <div class="cartao">
          <h1>Ocorrência não encontrada</h1>
          <p>Ela pode ter sido removida ou o endereço está incorreto.</p>
          <a class="botao" href="#/lista">Ver todas as ocorrências</a>
        </div>
      </div>`;
    return;
  }

  definirTitulo(ocorrencia.titulo);
  const logado = Boolean(usuarioLogado());
  const souAutor = ocorrencia.autor_id === idUsuario();
  const podeEditar = souAutor && ocorrencia.status === 'pendente';
  const podeExcluir = podeEditar || ehModerador();

  container.innerHTML = `
    <div class="container">
      <p><a href="#/lista">← Voltar para a lista</a></p>

      <div class="detalhe">
        <div>
          <div style="display:flex;gap:.75rem;align-items:flex-start;justify-content:space-between;flex-wrap:wrap">
            <h1 style="margin:0">${escapar(ocorrencia.titulo)}</h1>
            ${chipStatus(ocorrencia.status)}
          </div>

          ${
            ocorrencia.foto_url
              ? `<img class="detalhe__foto" style="margin-top:1rem"
                     src="${escapar(ocorrencia.foto_url)}"
                     alt="Foto enviada por ${escapar(ocorrencia.autor_nome)} mostrando a ocorrência: ${escapar(ocorrencia.titulo)}">`
              : `<div class="detalhe__sem-foto" style="margin-top:1rem" role="img"
                     aria-label="Esta ocorrência não possui foto">
                   <span aria-hidden="true">🖼️</span>
                 </div>`
          }

          <p style="margin-top:1.25rem">${escapar(ocorrencia.descricao)}</p>

          <div id="mapa-mini" class="detalhe__mapa" aria-label="Localização da ocorrência no mapa"></div>
        </div>

        <div>
          <div class="cartao">
            <h2 style="font-size:1.1rem">Informações</h2>
            <ul class="lista-meta">
              <li><strong>Categoria:</strong> ${escapar(ocorrencia.categoria_nome)}</li>
              <li><strong>Status:</strong> ${escapar(ROTULOS_STATUS[ocorrencia.status] ?? ocorrencia.status)}</li>
              <li><strong>Referência:</strong> ${escapar(ocorrencia.referencia)}</li>
              <li><strong>Público afetado:</strong> ${escapar(rotulosPublico(ocorrencia.publico))}</li>
              <li><strong>Registrada por:</strong> ${escapar(ocorrencia.autor_nome)}</li>
              <li><strong>Data:</strong> ${dataCurta(ocorrencia.criado_em)}</li>
              ${ocorrencia.resolvido_em ? `<li><strong>Resolvida em:</strong> ${dataCurta(ocorrencia.resolvido_em)}</li>` : ''}
            </ul>

            <div class="linha-acoes">
              <button type="button" class="botao" id="botao-apoio" aria-pressed="false">
                👍 <span id="texto-apoio">Apoiar</span> (<span id="contador-apoio">${ocorrencia.total_apoios}</span>)
              </button>

              ${
                ehModerador()
                  ? `<div class="campo" style="min-width:190px;margin:0">
                       <label for="moderar">Alterar status (moderador)</label>
                       <select id="moderar">
                         ${Object.entries(ROTULOS_STATUS)
                           .map(
                             ([valor, rotulo]) =>
                               `<option value="${valor}" ${valor === ocorrencia.status ? 'selected' : ''}>${escapar(rotulo)}</option>`
                           )
                           .join('')}
                       </select>
                     </div>`
                  : ''
              }
            </div>

            <div id="area-denuncia">
              ${
                logado
                  ? `<button type="button" class="botao botao--secundario" id="abrir-denuncia">Denunciar informação</button>`
                  : ''
              }
            </div>

            ${
              podeEditar || podeExcluir
                ? `<div class="linha-acoes" style="margin-top:.75rem;padding-top:.75rem;border-top:1px solid var(--borda)">
                     ${podeEditar ? `<a class="botao botao--secundario" href="#/cadastrar?editar=${ocorrencia.id}">Editar ocorrência</a>` : ''}
                     ${podeExcluir ? `<button type="button" class="botao botao--perigo" id="excluir-ocorrencia">Excluir</button>` : ''}
                   </div>`
                : ''
            }
          </div>

          <div class="cartao" style="margin-top:1rem">
            <h2 style="font-size:1.1rem">Histórico</h2>
            <ul class="lista-historico" id="historico"><li>Carregando…</li></ul>
          </div>
        </div>
      </div>

      <section class="cartao" style="margin-top:1.5rem" aria-labelledby="titulo-comentarios">
        <h2 id="titulo-comentarios" style="font-size:1.1rem">Comentários</h2>
        <div id="comentarios"><p class="carregando">Carregando…</p></div>

        ${
          logado
            ? `<form class="formulario" id="form-comentario" style="margin-top:1rem">
                 <div class="campo campo--obrigatorio">
                   <label for="texto-comentario">Deixe um comentário</label>
                   <textarea id="texto-comentario" maxlength="1000" required
                             placeholder="Ex.: passei hoje no local e a situação continua igual."></textarea>
                 </div>
                 <button type="submit" class="botao">Enviar comentário</button>
               </form>`
            : `<p class="ajuda"><a href="#/entrar?voltar=${encodeURIComponent(`#/ocorrencia/${ocorrencia.id}`)}">Entre</a> para apoiar ou comentar.</p>`
        }
      </section>
    </div>
  `;

  desenharMiniMapa(ocorrencia);
  await preencherHistorico(container, ocorrencia.id);
  await preencherComentarios(container, ocorrencia.id);
  configurarApoio(container, ocorrencia);
  configurarModeracao(container, ocorrencia);
  configurarDenuncia(container, ocorrencia);
  configurarComentario(container, ocorrencia);
  configurarExclusao(container, ocorrencia);
}

/* ---------------------------------------------------------------- exclusão */

function configurarExclusao(container, ocorrencia) {
  const botao = container.querySelector('#excluir-ocorrencia');
  if (!botao) return;

  botao.addEventListener('click', async () => {
    const confirmado = window.confirm(
      'Excluir esta ocorrência? A ação não pode ser desfeita.'
    );
    if (!confirmado) return;

    botao.disabled = true;
    botao.textContent = 'Excluindo…';

    try {
      await excluirOcorrencia(ocorrencia.id, ocorrencia.foto_url);
      aviso('Ocorrência excluída.', 'sucesso');
      location.hash = '#/lista';
    } catch (erro) {
      aviso(mensagemErro(erro), 'erro');
      botao.disabled = false;
      botao.textContent = 'Excluir';
    }
  });
}

/* ----------------------------------------------------------------- mini mapa */

function desenharMiniMapa(ocorrencia) {
  mapaMini = criarMapa('mapa-mini', {
    lat: ocorrencia.latitude,
    lng: ocorrencia.longitude,
    zoom: 17,
    scrollWheelZoom: false
  });
  desenharPontos(grupoDePontos(mapaMini), [ocorrencia]);
  setTimeout(() => mapaMini?.invalidateSize(), 150);
}

/* ------------------------------------------------------------------ histórico */

async function preencherHistorico(container, id) {
  const alvo = container.querySelector('#historico');
  if (!alvo) return;
  try {
    const registros = await listarHistorico(id);
    if (registros.length === 0) {
      alvo.innerHTML = '<li>Sem movimentações registradas.</li>';
      return;
    }
    alvo.innerHTML = registros
      .map(
        (h) => `
        <li>
          <span class="chip chip--${escapar(h.para)}">${escapar(ROTULOS_STATUS[h.para] ?? h.para)}</span>
          <span>${dataHora(h.criado_em)}</span>
          <span class="ajuda">por ${escapar(h.autor_nome)}</span>
        </li>`
      )
      .join('');
  } catch {
    alvo.innerHTML = '<li>Não foi possível carregar o histórico.</li>';
  }
}

/* ----------------------------------------------------------------- comentários */

async function preencherComentarios(container, id) {
  const alvo = container.querySelector('#comentarios');
  if (!alvo) return;
  try {
    const lista = await listarComentarios(id);
    if (lista.length === 0) {
      alvo.innerHTML = '<p class="ajuda">Ainda não há comentários. Seja o primeiro.</p>';
      return;
    }
    alvo.innerHTML = lista
      .map(
        (c) => `
        <article class="comentario ${c.oculto ? 'comentario--oculto' : ''}">
          <p style="margin:0">
            <span class="comentario__autor">${escapar(c.autor_nome)}</span>
            <span class="comentario__data">${dataHora(c.criado_em)}</span>
          </p>
          <p style="margin:.25rem 0 0">${escapar(c.texto)}</p>
          ${c.oculto ? '<p class="ajuda">Comentário oculto pela moderação.</p>' : ''}
        </article>`
      )
      .join('');
  } catch (erro) {
    alvo.innerHTML = `<p>${mensagemErro(erro)}</p>`;
  }
}

function configurarComentario(container, ocorrencia) {
  const form = container.querySelector('#form-comentario');
  if (!form) return;

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const campo = form.querySelector('#texto-comentario');
    const texto = campo.value.trim();

    if (texto.length < 2) {
      aviso('Escreva um comentário antes de enviar.', 'erro');
      campo.focus();
      return;
    }

    const botao = form.querySelector('button[type="submit"]');
    botao.disabled = true;
    try {
      await comentar(ocorrencia.id, texto);
      campo.value = '';
      aviso('Comentário publicado.', 'sucesso');
      await preencherComentarios(container, ocorrencia.id);
    } catch (erro) {
      aviso(mensagemErro(erro), 'erro');
    } finally {
      botao.disabled = false;
    }
  });
}

/* ---------------------------------------------------------------------- apoio */

function configurarApoio(container, ocorrencia) {
  const botao = container.querySelector('#botao-apoio');
  if (!botao) return;

  const texto = container.querySelector('#texto-apoio');
  const contador = container.querySelector('#contador-apoio');
  let apoiado = false;

  if (usuarioLogado()) {
    jaApoiou(ocorrencia.id).then((sim) => {
      apoiado = sim;
      botao.setAttribute('aria-pressed', String(sim));
      texto.textContent = sim ? 'Apoiado' : 'Apoiar';
    });
  }

  botao.addEventListener('click', async () => {
    if (!usuarioLogado()) {
      exigirLogin(`#/ocorrencia/${ocorrencia.id}`);
      return;
    }
    botao.disabled = true;
    try {
      if (apoiado) await retirarApoio(ocorrencia.id);
      else await apoiar(ocorrencia.id);

      apoiado = !apoiado;
      botao.setAttribute('aria-pressed', String(apoiado));
      texto.textContent = apoiado ? 'Apoiado' : 'Apoiar';

      const atual = Number(contador.textContent) || 0;
      contador.textContent = String(apoiado ? atual + 1 : Math.max(0, atual - 1));
    } catch (erro) {
      aviso(mensagemErro(erro), 'erro');
    } finally {
      botao.disabled = false;
    }
  });
}

/* ----------------------------------------------------------------- moderação */

function configurarModeracao(container, ocorrencia) {
  const seletor = container.querySelector('#moderar');
  if (!seletor) return;

  seletor.addEventListener('change', async () => {
    const novo = seletor.value;
    if (novo === ocorrencia.status) return;

    seletor.disabled = true;
    try {
      await alterarStatus(ocorrencia.id, novo);
      aviso('Status atualizado.', 'sucesso');
      await preencherHistorico(container, ocorrencia.id);

      const chip = container.querySelector('.detalhe .chip');
      if (chip) {
        chip.className = `chip chip--${novo}`;
        chip.textContent = ROTULOS_STATUS[novo];
      }
      ocorrencia.status = novo;
    } catch (erro) {
      aviso(mensagemErro(erro), 'erro');
      seletor.value = ocorrencia.status;
    } finally {
      seletor.disabled = false;
    }
  });
}

/* ------------------------------------------------------------------ denúncia */

function configurarDenuncia(container, ocorrencia) {
  const abrir = container.querySelector('#abrir-denuncia');
  const area = container.querySelector('#area-denuncia');
  if (!abrir || !area) return;

  abrir.addEventListener('click', () => {
    area.innerHTML = `
      <form class="formulario" id="form-denuncia" style="margin-top:1rem">
        <div class="campo campo--obrigatorio">
          <label for="motivo">Por que esta ocorrência é inadequada?</label>
          <select id="motivo" required>
            <option value="informacao_falsa">Informação falsa</option>
            <option value="local_errado">Local errado</option>
            <option value="duplicada">Já existe outra igual</option>
            <option value="conteudo_ofensivo">Conteúdo ofensivo</option>
            <option value="outro">Outro motivo</option>
          </select>
        </div>
        <div class="campo">
          <label for="detalhe">Detalhe (opcional)</label>
          <textarea id="detalhe" maxlength="500"></textarea>
        </div>
        <div class="linha-acoes">
          <button type="submit" class="botao botao--perigo">Enviar denúncia</button>
          <button type="button" class="botao botao--secundario" id="cancelar-denuncia">Cancelar</button>
        </div>
      </form>`;

    const form = area.querySelector('#form-denuncia');
    area.querySelector('#cancelar-denuncia').addEventListener('click', () => {
      area.innerHTML = `<button type="button" class="botao botao--secundario" id="abrir-denuncia">Denunciar informação</button>`;
      configurarDenuncia(container, ocorrencia);
    });

    form.addEventListener('submit', async (evento) => {
      evento.preventDefault();
      try {
        await denunciar(ocorrencia.id, form.motivo.value, form.detalhe.value.trim());
        area.innerHTML = '<p class="ajuda">Denúncia enviada. Obrigado por ajudar a manter o mapa confiável.</p>';
        aviso('Denúncia registrada.', 'sucesso');
      } catch (erro) {
        aviso(mensagemErro(erro), 'erro');
      }
    });
  });
}

export function desmontar() {
  if (mapaMini) {
    mapaMini.remove();
    mapaMini = null;
  }
}
