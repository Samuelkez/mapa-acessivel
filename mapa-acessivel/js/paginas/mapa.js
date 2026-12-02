/**
 * mapa.js (tela) — mapa em tela cheia com filtros por categoria e status.
 */
import { listarCategorias, listarOcorrencias } from '../dados.js';
import {
  criarMapa, grupoDePontos, desenharPontos, enquadrar, htmlLegenda, marcadorUsuario
} from '../mapa.js';
import { CONFIG } from '../config.js';
import {
  escapar, definirTitulo, mensagemErro, aviso, ROTULOS_STATUS,
  obterLocalizacao, mensagemLocalizacao
} from '../ui.js';

let mapa = null;
let grupo = null;
let marcaUsuario = null;
let temporizadorBusca = null;

export async function montar(container) {
  definirTitulo('Mapa');

  container.innerHTML = `
    <div class="tela-mapa">
      <aside class="painel-filtros" aria-labelledby="titulo-filtros">
        <h2 id="titulo-filtros">Filtrar ocorrências</h2>

        <div class="campo">
          <label for="busca">Buscar</label>
          <input type="search" id="busca" placeholder="Título ou referência">
        </div>

        <fieldset>
          <legend>Categoria</legend>
          <div class="lista-filtros" id="filtros-categoria">
            <p class="ajuda">Carregando…</p>
          </div>
        </fieldset>

        <fieldset>
          <legend>Status</legend>
          <div class="lista-filtros">
            ${Object.entries(ROTULOS_STATUS)
              .filter(([status]) => status !== 'cancelado')
              .map(
                ([status, rotulo]) => `
              <label class="opcao">
                <input type="checkbox" class="filtro-status" value="${status}">
                ${escapar(rotulo)}
              </label>`
              )
              .join('')}
          </div>
        </fieldset>

        <label class="opcao">
          <input type="checkbox" id="apenas-nao-resolvidas">
          Apenas não resolvidas
        </label>

        <div class="linha-acoes" style="margin:0">
          <button type="button" class="botao botao--secundario" id="limpar">Limpar filtros</button>
          <button type="button" class="botao" id="minha-localizacao">Onde estou</button>
        </div>

        <div id="aviso-localizacao" hidden
             style="border:2px solid #F59E0B;border-radius:10px;padding:.7rem;font-size:.85rem;line-height:1.4">
        </div>

        <p class="contador-resultados" id="contador" role="status"></p>

        <div>
          <h3 style="font-size:.9rem;margin-bottom:.4rem">Legenda</h3>
          ${htmlLegenda()}
        </div>
      </aside>

      <div id="mapa" aria-label="Mapa com as ocorrências registradas"></div>
    </div>
  `;

  // Marca desta montagem: se outra navegação começar, esta é abandonada.
  const pagina = container.dataset.pagina;

  mapa = criarMapa('mapa', CONFIG.CENTRO);
  grupo = grupoDePontos(mapa);

  const caixaCategorias = container.querySelector('#filtros-categoria');
  const contador = container.querySelector('#contador');
  if (!caixaCategorias || !contador) return;

  // 1. Categorias viram caixas de seleção
  try {
    const categorias = await listarCategorias();
    if (container.dataset.pagina !== pagina) return;

    caixaCategorias.innerHTML = categorias
      .map(
        (c) => `
        <label class="opcao">
          <input type="checkbox" class="filtro-categoria" value="${escapar(c.slug)}">
          ${escapar(c.nome)}
        </label>`
      )
      .join('');
  } catch (erro) {
    caixaCategorias.innerHTML = `<p class="ajuda">${mensagemErro(erro)}</p>`;
  }

  // 2. Função que lê a tela e recarrega os pontos
  async function carregar() {
    const busca = container.querySelector('#busca');
    const apenas = container.querySelector('#apenas-nao-resolvidas');
    if (!busca || !apenas) return;   // a tela já foi trocada

    const filtros = {
      busca: busca.value,
      categorias: [...container.querySelectorAll('.filtro-categoria:checked')].map((i) => i.value),
      status: [...container.querySelectorAll('.filtro-status:checked')].map((i) => i.value),
      apenasNaoResolvidas: apenas.checked
    };

    try {
      const lista = await listarOcorrencias(filtros);
      if (container.dataset.pagina !== pagina) return;

      desenharPontos(grupo, lista);
      enquadrar(mapa, lista, CONFIG.CENTRO);
      contador.textContent = `${lista.length} ${lista.length === 1 ? 'ocorrência' : 'ocorrências'} no mapa`;
    } catch (erro) {
      contador.textContent = mensagemErro(erro);
    }
  }

  // 3. Eventos dos filtros
  container.querySelector('#busca').addEventListener('input', () => {
    clearTimeout(temporizadorBusca);
    temporizadorBusca = setTimeout(carregar, 400);
  });
  container.querySelectorAll('input[type="checkbox"]').forEach((caixa) => {
    caixa.addEventListener('change', carregar);
  });

  container.querySelector('#limpar').addEventListener('click', () => {
    container.querySelectorAll('input[type="checkbox"]').forEach((c) => { c.checked = false; });
    container.querySelector('#busca').value = '';
    carregar();
  });

  const botaoLocalizacao = container.querySelector('#minha-localizacao');

  botaoLocalizacao.addEventListener('click', async () => {
    const rotuloOriginal = botaoLocalizacao.textContent;
    botaoLocalizacao.disabled = true;
    botaoLocalizacao.textContent = 'Localizando…';

    try {
      const { lat, lng, precisao, fonte, cidade } = await obterLocalizacao({
        aproximada: CONFIG.LOCALIZACAO_POR_IP
      });
      const aproximada = fonte === 'ip';

      if (marcaUsuario) marcaUsuario.remove();
      marcaUsuario = marcadorUsuario(mapa, {
        lat,
        lng,
        rotulo: aproximada ? 'Localização aproximada (arraste para ajustar)' : 'Você está aqui',
        arrastavel: aproximada
      });

      if (aproximada) {
        marcaUsuario.on('dragend', () => {
          const ponto = marcaUsuario.getLatLng();
          aviso(
            `Posição ajustada por você: ${ponto.lat.toFixed(5)}, ${ponto.lng.toFixed(5)}`,
            'sucesso',
            6000
          );
        });
      }

      // Círculo mostrando a margem de erro (só faz sentido quando é GPS)
      if (!aproximada && precisao && precisao < 5000) {
        window.L.circle([lat, lng], {
          radius: precisao,
          color: '#1D4ED8',
          weight: 1,
          fillColor: '#1D4ED8',
          fillOpacity: 0.12
        }).addTo(mapa);
      }

      mapa.flyTo([lat, lng], aproximada ? 12 : 17, { duration: 0.8 });

      const painelOk = container.querySelector('#aviso-localizacao');
      if (painelOk) painelOk.hidden = true;

      if (aproximada) {
        aviso(
          `Localização aproximada${cidade ? ` — ${cidade}` : ''}. ` +
          'Arraste o alfinete azul até o seu ponto, ou ative a localização do sistema para precisão de rua.',
          '',
          9000
        );
      } else {
        aviso('Mapa centralizado na sua localização.', 'sucesso');
      }
    } catch (erro) {
      console.warn('Geolocalização falhou:', erro?.code, erro?.message);
      aviso(mensagemLocalizacao(erro), 'erro', 10000);

      const painel = container.querySelector('#aviso-localizacao');
      if (painel) {
        painel.hidden = false;
        painel.innerHTML = `
          <strong>Não foi possível obter sua localização.</strong>
          <p class="ajuda" style="margin:.35rem 0 0">
            ${escapar(mensagemLocalizacao(erro))}
          </p>
          <p class="ajuda" style="margin:.35rem 0 0">
            No Windows: <strong>Configurações › Privacidade e segurança › Localização</strong>,
            ative os serviços de localização. No Android: <strong>Configurações › Localização</strong>.
          </p>`;
      }
    } finally {
      botaoLocalizacao.disabled = false;
      botaoLocalizacao.textContent = rotuloOriginal;
    }
  });

  await carregar();

  // O Leaflet precisa recalcular o tamanho quando a tela muda
  setTimeout(() => mapa?.invalidateSize(), 200);
}

export function desmontar() {
  if (mapa) {
    mapa.remove();
    mapa = null;
    grupo = null;
    marcaUsuario = null;
  }
  clearTimeout(temporizadorBusca);
}
