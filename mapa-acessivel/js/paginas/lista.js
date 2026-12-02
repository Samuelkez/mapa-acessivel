/**
 * lista.js — todas as ocorrências em cartões, com busca e filtros.
 * Esta tela é também a alternativa acessível ao mapa (RF25 da modelagem).
 */
import { listarOcorrencias, listarCategorias } from '../dados.js';
import {
  chipStatus, dataCurta, escapar, definirTitulo, mensagemErro, blocoVazio, rotulosPublico
} from '../ui.js';

let temporizadorBusca = null;

export async function montar(container) {
  definirTitulo('Ocorrências');

  container.innerHTML = `
    <div class="container">
      <h1>Lista de Ocorrências</h1>
      <p class="ajuda">Todas as barreiras e pontos de acessibilidade registrados pela comunidade.</p>

      <form class="cartao" id="form-filtros" role="search" style="margin-bottom:1.5rem" aria-label="Filtrar ocorrências">
        <div class="grade-2" style="grid-template-columns:2fr 1fr 1fr">
          <div class="campo">
            <label for="busca">Buscar</label>
            <input type="search" id="busca" name="busca" placeholder="Título, descrição ou referência">
          </div>
          <div class="campo">
            <label for="filtro-categoria">Categoria</label>
            <select id="filtro-categoria" name="categoria">
              <option value="">Todas</option>
            </select>
          </div>
          <div class="campo">
            <label for="filtro-status">Status</label>
            <select id="filtro-status" name="status">
              <option value="">Todos</option>
              <option value="pendente">Pendente</option>
              <option value="em_analise">Em análise</option>
              <option value="em_andamento">Em andamento</option>
              <option value="resolvido">Resolvido</option>
            </select>
          </div>
        </div>

        <label class="opcao" style="margin-top:1rem">
          <input type="checkbox" id="apenas-nao-resolvidas">
          Mostrar apenas as que ainda não foram resolvidas
        </label>
      </form>

      <p class="contador-resultados" id="contador" role="status"></p>
      <div id="resultados"><p class="carregando">Carregando…</p></div>
    </div>
  `;

  const pagina = container.dataset.pagina;
  const selectCategoria = container.querySelector('#filtro-categoria');
  const alvo = container.querySelector('#resultados');
  const contador = container.querySelector('#contador');
  if (!selectCategoria || !alvo || !contador) return;

  // Preenche o filtro de categorias
  try {
    const categorias = await listarCategorias();
    if (container.dataset.pagina !== pagina) return;

    selectCategoria.insertAdjacentHTML(
      'beforeend',
      categorias.map((c) => `<option value="${escapar(c.slug)}">${escapar(c.nome)}</option>`).join('')
    );
  } catch (erro) {
    console.error(erro);
  }

  async function carregar() {
    const busca = container.querySelector('#busca');
    const campoStatus = container.querySelector('#filtro-status');
    const apenas = container.querySelector('#apenas-nao-resolvidas');
    if (!busca || !campoStatus || !apenas) return;   // a tela já foi trocada

    const filtros = {
      busca: busca.value,
      categorias: selectCategoria.value ? [selectCategoria.value] : [],
      status: campoStatus.value ? [campoStatus.value] : [],
      apenasNaoResolvidas: apenas.checked
    };

    try {
      const lista = await listarOcorrencias(filtros);
      if (container.dataset.pagina !== pagina) return;

      contador.textContent = `${lista.length} ${lista.length === 1 ? 'ocorrência encontrada' : 'ocorrências encontradas'}`;

      if (lista.length === 0) {
        alvo.innerHTML = blocoVazio(
          'Nenhuma ocorrência encontrada.',
          'Tente remover algum filtro ou cadastre você mesmo o problema.',
          '<a class="botao" href="#/cadastrar">Reportar ocorrência</a>'
        );
        return;
      }

      alvo.innerHTML = `
        <ul class="lista-ocorrencias" style="list-style:none;padding:0;margin:0">
          ${lista.map(cartao).join('')}
        </ul>`;
    } catch (erro) {
      alvo.innerHTML = `<div class="cartao"><p>${mensagemErro(erro)}</p></div>`;
    }
  }

  container.querySelector('#busca').addEventListener('input', () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(carregar, 400);
  });
  container.querySelector('#form-filtros').addEventListener('change', carregar);
  container.querySelector('#form-filtros').addEventListener('submit', (e) => {
    e.preventDefault();
    carregar();
  });

  await carregar();
}

function cartao(o) {
  return `
    <li class="cartao cartao-ocorrencia">
      <div class="cartao-ocorrencia__topo">
        <h2><a href="#/ocorrencia/${o.id}">${escapar(o.titulo)}</a></h2>
        ${chipStatus(o.status)}
      </div>

      <p class="cartao-ocorrencia__meta">
        <span>${escapar(o.categoria_nome)}</span>
        <span>${dataCurta(o.criado_em)}</span>
        <span>por ${escapar(o.autor_nome)}</span>
      </p>

      <p class="cartao-ocorrencia__descricao">${escapar(o.descricao)}</p>
      <p class="cartao-ocorrencia__meta"><span>Público afetado: ${escapar(rotulosPublico(o.publico))}</span></p>

      <div class="cartao-ocorrencia__rodape">
        <span class="cartao-ocorrencia__meta">
          <span aria-label="${o.total_apoios} apoios">👍 ${o.total_apoios}</span>
          <span aria-label="${o.total_comentarios} comentários">💬 ${o.total_comentarios}</span>
        </span>
        <a class="botao botao--secundario" href="#/ocorrencia/${o.id}">Ver detalhes</a>
      </div>
    </li>`;
}
