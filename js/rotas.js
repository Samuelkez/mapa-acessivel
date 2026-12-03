/**
 * rotas.js — roteador simples baseado no que vem depois do "#" da URL.
 *
 * Por que "#"? Porque o navegador não pede nada ao servidor: funciona igual
 * na Vercel, no Netlify ou abrindo o arquivo no computador, sem configuração.
 */
import { usuarioLogado, exigirLogin } from './sessao.js';
import { mensagemErro, aviso } from './ui.js';

const ROTAS = [
  { caminho: '/',              carregar: () => import('./paginas/entrada.js') },
  { caminho: '/entrar',        carregar: () => import('./paginas/entrar.js') },
  { caminho: '/painel',        carregar: () => import('./paginas/painel.js'), exigeLogin: true },
  { caminho: '/mapa',          carregar: () => import('./paginas/mapa.js') },
  { caminho: '/lista',         carregar: () => import('./paginas/lista.js') },
  { caminho: '/ocorrencia/:id', carregar: () => import('./paginas/ocorrencia.js') },
  { caminho: '/cadastrar',     carregar: () => import('./paginas/cadastrar.js'), exigeLogin: true },
  { caminho: '/rota',          carregar: () => import('./paginas/rota.js') }
];

let moduloAtual = null;
let contadorRender = 0;

/** Compara "/ocorrencia/:id" com "/ocorrencia/abc" e devolve { id: "abc" }. */
function casar(padrao, caminho) {
  const partesPadrao = padrao.split('/').filter(Boolean);
  const partesCaminho = caminho.split('/').filter(Boolean);
  if (partesPadrao.length !== partesCaminho.length) return null;

  const params = {};
  for (let i = 0; i < partesPadrao.length; i++) {
    const p = partesPadrao[i];
    if (p.startsWith(':')) {
      params[p.slice(1)] = decodeURIComponent(partesCaminho[i]);
    } else if (p !== partesCaminho[i]) {
      return null;
    }
  }
  return params;
}

export function rotaAtual() {
  return location.hash.replace(/^#/, '') || '/';
}

export async function renderizar() {
  // Cada navegação ganha um número. Se outra começar antes desta terminar,
  // a antiga é descartada — evita que duas telas montem ao mesmo tempo.
  const meuTurno = String(++contadorRender);

  const bruto = rotaAtual();
  const [caminhoBruto, queryBruta] = bruto.split('?');
  const caminho = caminhoBruto || '/';
  const query = new URLSearchParams(queryBruta ?? '');
  const principal = document.getElementById('conteudo');

  let rota = null;
  let params = {};
  for (const candidata of ROTAS) {
    const encontrados = casar(candidata.caminho, caminho);
    if (encontrados) { rota = candidata; params = encontrados; break; }
  }

  // Rota inexistente
  if (!rota) {
    principal.innerHTML = `
      <div class="container container--estreito">
        <div class="cartao">
          <h1>Página não encontrada</h1>
          <p>O endereço <code>${caminho.replace(/[<>&"]/g, '')}</code> não existe neste sistema.</p>
          <a class="botao" href="#/mapa">Ir para o mapa</a>
        </div>
      </div>`;
    document.title = 'Página não encontrada';
    return;
  }

  // Exige login?
  if (rota.exigeLogin && !usuarioLogado()) {
    exigirLogin(`#${caminho}`);
    return;
  }

  // Desmonta a tela anterior (remove mapas, ouvintes etc.)
  try {
    if (moduloAtual?.desmontar) await moduloAtual.desmontar();
  } catch { /* tela anterior já pode ter saído */ }
  moduloAtual = null;

  principal.innerHTML = '<p class="carregando" role="status">Carregando…</p>';

  try {
    const modulo = await rota.carregar();

    // Outra navegação começou enquanto o módulo carregava: desiste desta.
    if (meuTurno !== String(contadorRender)) return;

    moduloAtual = modulo;

    // Limpa a tela e monta a nova
    principal.innerHTML = '';
    principal.dataset.pagina = meuTurno;
    await modulo.montar(principal, { params, query });

    // Leva o foco para o conteúdo: essencial para quem usa teclado/leitor de tela
    principal.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  } catch (erro) {
    console.error(erro);
    principal.innerHTML = `
      <div class="container container--estreito">
        <div class="cartao">
          <h1>Não foi possível abrir a tela</h1>
          <p>${mensagemErro(erro)}</p>
          <a class="botao" href="#/mapa">Voltar ao mapa</a>
        </div>
      </div>`;
    aviso(mensagemErro(erro), 'erro');
  }

  marcarMenuAtivo(caminho);
}

function marcarMenuAtivo(caminho) {
  document.querySelectorAll('.menu a').forEach((link) => {
    const destino = link.getAttribute('href')?.replace(/^#/, '') ?? '';
    const ativo = destino === caminho || (destino !== '/' && caminho.startsWith(destino));
    if (ativo) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
}

export function iniciarRoteador() {
  window.addEventListener('hashchange', renderizar);
  if (!location.hash) location.replace('#/');
  renderizar();
}
