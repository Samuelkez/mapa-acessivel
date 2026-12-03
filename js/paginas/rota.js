/**
 * rota.js — cálculo de trajeto e destaque das barreiras no caminho.
 *
 * Limitação assumida (e registrada no TCC): o sistema NÃO desvia
 * automaticamente das barreiras; ele mostra quais estão no percurso para que
 * a pessoa decida. O desvio automático é trabalho futuro.
 */
import { calcularRota, listarOcorrencias } from '../dados.js';
import {
  criarMapa, desenharTrajeto, barreirasNoTrajeto, marcadorSimples,
  desenharPontos, grupoDePontos
} from '../mapa.js';
import { CONFIG } from '../config.js';
import { escapar, definirTitulo, aviso, mensagemErro, chipStatus } from '../ui.js';

let mapa = null;
let camadaTrajeto = null;
let grupoBarreiras = null;
let marcas = [];
let origem = null;
let destino = null;
let ocorrencias = [];

export async function montar(container) {
  definirTitulo('Rota sem barreiras');

  container.innerHTML = `
    <div class="container">
      <h1>Rota sem barreiras</h1>
      <p class="ajuda">
        Marque no mapa a origem e o destino. O sistema calcula o caminho e mostra
        quais barreiras estão a até ${CONFIG.RAIO_PERCURSO_METROS} metros do trajeto.
      </p>

      <div class="tela-rota">
        <div class="painel-rota">
          <div class="cartao">
            <ol style="margin:0;padding-left:1.2rem;display:grid;gap:.35rem">
              <li>Clique no mapa para marcar a <strong>origem</strong>.</li>
              <li>Clique de novo para marcar o <strong>destino</strong>.</li>
              <li>Clique em <strong>Traçar rota</strong>.</li>
            </ol>

            <p class="ajuda" style="margin-top:1rem" id="texto-origem">Origem: não definida</p>
            <p class="ajuda" id="texto-destino">Destino: não definido</p>

            <div class="linha-acoes">
              <button type="button" class="botao" id="tracar" disabled>Traçar rota</button>
              <button type="button" class="botao botao--secundario" id="limpar">Limpar</button>
            </div>

            <p class="erro-campo" id="erro-rota" role="alert" hidden></p>
          </div>

          <div class="cartao" id="resultado" hidden>
            <h2 style="font-size:1rem">Resultado</h2>
            <p id="resumo" style="margin-bottom:.5rem"></p>

            <h3 style="font-size:.95rem">Barreiras no percurso</h3>
            <div id="barreiras"><p class="ajuda">Nenhuma barreira encontrada no trajeto.</p></div>

            <h3 style="font-size:.95rem;margin-top:1rem">Passo a passo</h3>
            <ol class="passos-rota" id="passos"></ol>
          </div>
        </div>

        <div id="mapa-rota" aria-label="Mapa para escolher origem, destino e ver o trajeto"></div>
      </div>
    </div>
  `;

  mapa = criarMapa('mapa-rota', CONFIG.CENTRO);
  grupoBarreiras = grupoDePontos(mapa);

  mapa.on('click', (evento) => {
    const ponto = { lat: evento.latlng.lat, lng: evento.latlng.lng };

    if (!origem) {
      origem = ponto;
      marcas.push(marcadorSimples(mapa, ponto, 'Origem', 'A', '#0F5C7F'));
      container.querySelector('#texto-origem').textContent =
        `Origem: ${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)}`;
    } else if (!destino) {
      destino = ponto;
      marcas.push(marcadorSimples(mapa, ponto, 'Destino', 'B', '#B45309'));
      container.querySelector('#texto-destino').textContent =
        `Destino: ${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)}`;
    } else {
      // Terceiro clique recomeça
      limpar(container);
      origem = ponto;
      marcas.push(marcadorSimples(mapa, ponto, 'Origem', 'A', '#0F5C7F'));
      container.querySelector('#texto-origem').textContent =
        `Origem: ${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)}`;
      container.querySelector('#texto-destino').textContent = 'Destino: não definido';
    }

    container.querySelector('#tracar').disabled = !(origem && destino);
  });

  container.querySelector('#limpar').addEventListener('click', () => limpar(container));
  container.querySelector('#tracar').addEventListener('click', () => tracar(container));

  try {
    ocorrencias = await listarOcorrencias({ limite: 2000 });
  } catch (erro) {
    console.error(erro);
  }
  if (!document.getElementById('mapa-rota')) return;

  setTimeout(() => mapa?.invalidateSize(), 200);
}

function limpar(container) {
  origem = null;
  destino = null;
  marcas.forEach((m) => m.remove());
  marcas = [];
  if (camadaTrajeto) { camadaTrajeto.remove(); camadaTrajeto = null; }
  if (grupoBarreiras) grupoBarreiras.clearLayers();

  container.querySelector('#texto-origem').textContent = 'Origem: não definida';
  container.querySelector('#texto-destino').textContent = 'Destino: não definido';
  container.querySelector('#tracar').disabled = true;
  container.querySelector('#resultado').hidden = true;
  container.querySelector('#erro-rota').hidden = true;
}

async function tracar(container) {
  const botao = container.querySelector('#tracar');
  const erro = container.querySelector('#erro-rota');
  erro.hidden = true;
  botao.disabled = true;
  botao.textContent = 'Calculando…';

  try {
    const rota = await calcularRota(origem, destino);

    if (camadaTrajeto) camadaTrajeto.remove();
    camadaTrajeto = desenharTrajeto(mapa, rota.coordenadas);
    mapa.fitBounds(camadaTrajeto.getBounds().pad(0.15));

    const noCaminho = barreirasNoTrajeto(ocorrencias, rota.coordenadas, CONFIG.RAIO_PERCURSO_METROS);

    // Desenha as barreiras do percurso no mapa (antes só apareciam na lista)
    desenharPontos(grupoBarreiras, noCaminho);

    container.querySelector('#resumo').innerHTML =
      `Distância: <strong>${rota.distanciaKm.toFixed(1)} km</strong> · ` +
      `Tempo estimado: <strong>${Math.round(rota.duracaoMin)} min</strong>`;

    const alvoBarreiras = container.querySelector('#barreiras');
    if (noCaminho.length === 0) {
      alvoBarreiras.innerHTML = '<p class="ajuda">Nenhuma barreira mapeada a até ' +
        `${CONFIG.RAIO_PERCURSO_METROS} m do trajeto. Mesmo assim, redobre a atenção.</p>`;
    } else {
      alvoBarreiras.innerHTML = `
        <p class="ajuda">${noCaminho.length} ${noCaminho.length === 1 ? 'barreira mapeada' : 'barreiras mapeadas'} perto do caminho (destacadas no mapa):</p>
        <ul style="list-style:none;padding:0;margin:0;display:grid;gap:.4rem">
          ${noCaminho
            .map(
              (o) => `
            <li style="display:flex;gap:.5rem;align-items:center;flex-wrap:wrap">
              <a href="#/ocorrencia/${o.id}">${escapar(o.titulo)}</a>
              ${chipStatus(o.status)}
            </li>`
            )
            .join('')}
        </ul>`;
    }

    const passos = container.querySelector('#passos');
    if (rota.passos.length === 0) {
      passos.innerHTML = '<li>O serviço não retornou instruções detalhadas.</li>';
    } else {
      passos.innerHTML = rota.passos
        .map((p) => `<li>${escapar(descreverPasso(p))}</li>`)
        .join('');
    }

    container.querySelector('#resultado').hidden = false;
    aviso('Rota calculada.', 'sucesso');
  } catch (falha) {
    erro.textContent = mensagemErro(falha);
    erro.hidden = false;
  } finally {
    botao.disabled = false;
    botao.textContent = 'Traçar rota';
  }
}

/** Transforma a instrução do OSRM em uma frase em português. */
function descreverPasso(passo) {
  const tipo = passo.maneuver?.type ?? 'continue';
  const via = passo.name ? ` na ${passo.name}` : '';
  const distancia = passo.distance >= 1000
    ? `${(passo.distance / 1000).toFixed(1)} km`
    : `${Math.round(passo.distance)} m`;

  const traducoes = {
    depart: 'Siga',
    arrive: 'Chegue ao destino',
    turn: 'Vire',
    'new name': 'Continue',
    continue: 'Continue',
    merge: 'Entre',
    fork: 'Mantenha-se',
    'end of road': 'No fim da via, siga',
    roundabout: 'Na rotatória, siga',
    'on ramp': 'Pegue o acesso',
    'off ramp': 'Saia',
    'use lane': 'Mantenha-se'
  };

  const acao = traducoes[tipo] ?? 'Siga';
  return tipo === 'arrive' ? `Chegue ao destino${via} · ${distancia}` : `${acao}${via} · ${distancia}`;
}

export function desmontar() {
  if (mapa) {
    mapa.remove();
    mapa = null;
  }
  camadaTrajeto = null;
  grupoBarreiras = null;
  marcas = [];
  origem = null;
  destino = null;
  ocorrencias = [];
}
