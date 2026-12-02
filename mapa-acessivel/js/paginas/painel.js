/**
 * painel.js — tela inicial de quem está logado.
 * Mostra números rápidos, atalhos e as ocorrências do próprio usuário.
 */
import { perfil, sair } from '../sessao.js';
import { contarPorStatus, listarMinhasOcorrencias } from '../dados.js';
import { CONFIG } from '../config.js';
import { chipStatus, dataCurta, escapar, definirTitulo, aviso, mensagemErro } from '../ui.js';

export async function montar(container) {
  definirTitulo('Painel');

  const nome = perfil()?.nome ?? 'usuário';
  const primeiroNome = nome.split(' ')[0];

  container.innerHTML = `
    <div class="container">
      <div class="saudacao">
        <h1>Olá, ${escapar(primeiroNome)}!</h1>
        <p>Bem-vindo(a) ao mapa colaborativo de acessibilidade de ${escapar(CONFIG.CIDADE)}.</p>
      </div>

      <section aria-labelledby="titulo-numeros" style="margin-bottom:2rem">
        <h2 id="titulo-numeros">Situação das ocorrências</h2>
        <div class="grade-cartoes" id="numeros">
          <div class="cartao"><p class="destaque-numero" aria-hidden="true">…</p><p>Carregando</p></div>
        </div>
      </section>

      <section aria-labelledby="titulo-acoes" style="margin-bottom:2rem">
        <h2 id="titulo-acoes">O que você quer fazer?</h2>
        <div class="grade-cartoes">
          <a class="acao-cartao" href="#/mapa">
            <span class="acao-cartao__icone" aria-hidden="true">🗺️</span>
            <h3>Visualizar mapa</h3>
            <p>Veja as ocorrências registradas na região.</p>
            <span class="acao-cartao__rodape">Abrir mapa →</span>
          </a>
          <a class="acao-cartao" href="#/cadastrar">
            <span class="acao-cartao__icone" aria-hidden="true">➕</span>
            <h3>Reportar problema</h3>
            <p>Cadastre uma barreira com foto e localização.</p>
            <span class="acao-cartao__rodape">Cadastrar →</span>
          </a>
          <a class="acao-cartao" href="#/lista">
            <span class="acao-cartao__icone" aria-hidden="true">📋</span>
            <h3>Lista de ocorrências</h3>
            <p>Busque, filtre e acompanhe o andamento.</p>
            <span class="acao-cartao__rodape">Ver lista →</span>
          </a>
          <a class="acao-cartao" href="#/rota">
            <span class="acao-cartao__icone" aria-hidden="true">🧭</span>
            <h3>Rota sem barreiras</h3>
            <p>Calcule um trajeto e veja as barreiras no caminho.</p>
            <span class="acao-cartao__rodape">Calcular rota →</span>
          </a>
        </div>
      </section>

      <section aria-labelledby="titulo-minhas">
        <div style="display:flex;flex-wrap:wrap;gap:1rem;align-items:center;justify-content:space-between;margin-bottom:1rem">
          <h2 id="titulo-minhas" style="margin:0">Minhas ocorrências</h2>
          <button type="button" class="botao botao--secundario" id="botao-sair">Sair da conta</button>
        </div>
        <div id="minhas"><p class="carregando" role="status">Carregando…</p></div>
      </section>
    </div>
  `;

  container.querySelector('#botao-sair').addEventListener('click', async () => {
    await sair();
    aviso('Você saiu da conta.');
    location.hash = '#/';
  });

  await Promise.all([preencherNumeros(container), preencherMinhas(container)]);
}

async function preencherNumeros(container) {
  const alvo = container.querySelector('#numeros');
  if (!alvo) return;
  try {
    const c = await contarPorStatus();
    const itens = [
      { rotulo: 'Total mapeado', valor: c.total },
      { rotulo: 'Pendentes', valor: c.pendente },
      { rotulo: 'Resolvidas', valor: c.resolvido }
    ];
    alvo.innerHTML = itens
      .map(
        (i) => `
        <div class="cartao">
          <p class="destaque-numero" aria-hidden="true">${i.valor}</p>
          <p><span class="sr-only">${i.valor}</span>${escapar(i.rotulo)}</p>
        </div>`
      )
      .join('');
  } catch (erro) {
    alvo.innerHTML = `<div class="cartao"><p>${mensagemErro(erro)}</p></div>`;
  }
}

async function preencherMinhas(container) {
  const alvo = container.querySelector('#minhas');
  if (!alvo) return;
  try {
    const lista = await listarMinhasOcorrencias();

    if (lista.length === 0) {
      alvo.innerHTML = `
        <div class="vazio cartao">
          <p><strong>Você ainda não cadastrou nenhuma ocorrência.</strong></p>
          <p>Comece pela calçada da sua rua.</p>
          <a class="botao" href="#/cadastrar">Reportar a primeira</a>
        </div>`;
      return;
    }

    alvo.innerHTML = `
      <ul class="grade-cartoes" style="list-style:none;padding:0;margin:0">
        ${lista
          .map(
            (o) => `
          <li class="cartao cartao-ocorrencia">
            <div class="cartao-ocorrencia__topo">
              <h3 style="margin:0;font-size:1rem">
                <a href="#/ocorrencia/${o.id}">${escapar(o.titulo)}</a>
              </h3>
              ${chipStatus(o.status)}
            </div>
            <p class="cartao-ocorrencia__meta">
              <span>${escapar(o.categoria_nome)}</span>
              <span>Criada em ${dataCurta(o.criado_em)}</span>
            </p>
          </li>`
          )
          .join('')}
      </ul>`;
  } catch (erro) {
    alvo.innerHTML = `<div class="cartao"><p>${mensagemErro(erro)}</p></div>`;
  }
}
