/**
 * mapa.js — tudo que envolve o Leaflet.
 * As telas chamam estas funções e não precisam conhecer o Leaflet.
 */
import { escapar, ROTULOS_STATUS } from './ui.js';

const L = window.L;
const URL_MAPA = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATRIBUICAO = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** Cores dos marcadores por status (mesmas da legenda). */
export const CORES_STATUS = {
  pendente: '#B45309',
  em_analise: '#1D4ED8',
  em_andamento: '#6D28D9',
  resolvido: '#047857',
  cancelado: '#B91C1C'
};

export function criarMapa(elemento, opcoes = {}) {
  const mapa = L.map(elemento, {
    center: [opcoes.lat ?? -4.4850148, opcoes.lng ?? -42.1095161],
    zoom: opcoes.zoom ?? 15,
    zoomControl: true,
    scrollWheelZoom: opcoes.scrollWheelZoom ?? true
  });

  L.tileLayer(URL_MAPA, {
    maxZoom: 19,
    attribution: ATRIBUICAO
  }).addTo(mapa);

  return mapa;
}

/** Cria um grupo de marcadores que pode ser limpo e redesenhado. */
export function grupoDePontos(mapa) {
  return L.layerGroup().addTo(mapa);
}

function icone(status) {
  const cor = CORES_STATUS[status] ?? '#475569';
  return L.divIcon({
    className: '',
    html: `<span class="marcador-ponto" style="--cor:${cor}"></span>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30]
  });
}

/** Marcador da posição atual do usuário (usado pelo botão "Onde estou"). */
export function marcadorUsuario(mapa, { lat, lng, rotulo = 'Você está aqui', arrastavel = false }) {
  const iconeUsuario = L.divIcon({
    className: '',
    html: '<span class="marcador-usuario"></span>',
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });
  return L.marker([lat, lng], {
    icon: iconeUsuario,
    title: rotulo,
    alt: rotulo,
    draggable: arrastavel
  })
    .bindTooltip(rotulo)
    .addTo(mapa);
}

/**
 * Alfinete do ponto que o usuário marcou no cadastro.
 * IMPORTANTE: sempre passar um ícone próprio. Sem ele, o Leaflet usa o
 * ícone padrão, cujas imagens não existem na pasta vendor/ e aparecem
 * quebradas.
 */
export function marcadorEscolhido(mapa, lat, lng) {
  const iconeEscolhido = L.divIcon({
    className: '',
    html: '<span class="marcador-ponto marcador-ponto--escolhido" style="--cor:#0B3B54"></span>',
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -30]
  });

  return L.marker([lat, lng], {
    icon: iconeEscolhido,
    draggable: true,
    title: 'Ponto escolhido',
    alt: 'Ponto escolhido para a ocorrência'
  }).addTo(mapa);
}

/** Ícone circular com uma letra (usado para origem e destino da rota). */
function iconeLetra(letra, cor) {
  return L.divIcon({
    className: '',
    html: `<span class="marcador-letra" style="--cor:${cor}">${letra}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -18]
  });
}

/** Marcador com letra (A = origem, B = destino). */
export function marcadorSimples(mapa, { lat, lng }, texto, letra = 'A', cor = '#0F5C7F') {
  return L.marker([lat, lng], {
    icon: iconeLetra(letra, cor),
    title: texto,
    alt: texto
  }).bindTooltip(texto).addTo(mapa);
}

/** Desenha (ou redesenha) os pontos no mapa. */
export function desenharPontos(grupo, ocorrencias, aoClicar) {
  grupo.clearLayers();

  for (const o of ocorrencias) {
    if (typeof o.latitude !== 'number' || typeof o.longitude !== 'number') continue;

    const marcador = L.marker([o.latitude, o.longitude], {
      icon: icone(o.status),
      title: o.titulo,
      alt: `Ocorrência: ${o.titulo}`
    });

    marcador.bindPopup(`
      <h3>${escapar(o.titulo)}</h3>
      <p>${escapar(o.categoria_nome)} · <strong>${escapar(ROTULOS_STATUS[o.status] ?? o.status)}</strong></p>
      <p><a href="#/ocorrencia/${o.id}">Ver detalhes</a></p>
    `);

    if (aoClicar) marcador.on('click', () => aoClicar(o));
    marcador.addTo(grupo);
  }
}

/** Ajusta o zoom para mostrar todos os pontos (ou volta ao centro). */
export function enquadrar(mapa, ocorrencias, centro) {
  const pontos = ocorrencias
    .filter((o) => typeof o.latitude === 'number')
    .map((o) => [o.latitude, o.longitude]);

  if (pontos.length === 0) {
    mapa.setView([centro.lat, centro.lng], centro.zoom ?? 14);
  } else if (pontos.length === 1) {
    mapa.setView(pontos[0], 16);
  } else {
    mapa.fitBounds(L.latLngBounds(pontos).pad(0.2));
  }
}

export function htmlLegenda() {
  return `
    <div class="legenda" aria-label="Legenda de cores por status">
      ${Object.entries(CORES_STATUS)
        .map(
          ([status, cor]) =>
            `<span><i style="background:${cor}" aria-hidden="true"></i>${escapar(ROTULOS_STATUS[status])}</span>`
        )
        .join('')}
    </div>`;
}

/** Desenha a linha do trajeto e devolve a camada criada. */
export function desenharTrajeto(mapa, coordenadas) {
  const pontos = coordenadas.map(([lon, lat]) => [lat, lon]);
  const linha = L.polyline(pontos, { color: '#0F5C7F', weight: 6, opacity: 0.85 }).addTo(mapa);
  return linha;
}

/* ------------------------------------------------------- cálculos de distância */

function distanciaMetros(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Distância (em metros) de um ponto até o segmento A–B.
 * Usa projeção plana local — suficiente para trechos de poucos quilômetros.
 */
function distanciaPontoSegmento(p, a, b) {
  const latMed = ((a.lat + b.lat) / 2) * (Math.PI / 180);
  const mPorGrauLat = 111320;
  const mPorGrauLon = 111320 * Math.cos(latMed);

  const px = p.lng * mPorGrauLon, py = p.lat * mPorGrauLat;
  const ax = a.lng * mPorGrauLon, ay = a.lat * mPorGrauLat;
  const bx = b.lng * mPorGrauLon, by = b.lat * mPorGrauLat;

  const dx = bx - ax, dy = by - ay;
  const comprimento2 = dx * dx + dy * dy;

  let t = comprimento2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / comprimento2;
  t = Math.max(0, Math.min(1, t));

  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}

/**
 * Barreiras que estão a menos de `raioMetros` do traçado.
 * @param {Array} ocorrencias
 * @param {Array<[number,number]>} coordenadas rota no formato [lon, lat]
 */
export function barreirasNoTrajeto(ocorrencias, coordenadas, raioMetros = 50) {
  const trechos = [];
  for (let i = 0; i < coordenadas.length - 1; i++) {
    trechos.push({
      a: { lat: coordenadas[i][1], lng: coordenadas[i][0] },
      b: { lat: coordenadas[i + 1][1], lng: coordenadas[i + 1][0] }
    });
  }

  return ocorrencias.filter((o) => {
    if (typeof o.latitude !== 'number') return false;
    if (o.status === 'resolvido' || o.status === 'cancelado') return false;

    const ponto = { lat: o.latitude, lng: o.longitude };
    return trechos.some(({ a, b }) => distanciaPontoSegmento(ponto, a, b) <= raioMetros);
  });
}

export { distanciaMetros };
