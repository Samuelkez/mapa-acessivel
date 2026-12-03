/**
 * app.js — ponto de entrada. Roda uma única vez, quando a página carrega.
 * Responsabilidades: preferências do usuário (tema e fonte), menu do celular,
 * início da sessão e arranque do roteador.
 */
import { iniciarSessao, usuarioLogado, perfil } from './sessao.js';
import { iniciarRoteador, renderizar } from './rotas.js';
import { aviso } from './ui.js';
import { BIBLIOTECA_OK } from './cliente.js';
import { VERSAO } from './config.js';

/* ------------------------------------------------------------------- tema */

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  const botao = document.getElementById('botao-tema');
  if (botao) botao.setAttribute('aria-pressed', String(tema === 'escuro'));
  try { localStorage.setItem('tema', tema); } catch { /* modo privado */ }
}

function alternarTema() {
  const atual = document.documentElement.dataset.tema === 'escuro' ? 'claro' : 'escuro';
  aplicarTema(atual);
}

/* ------------------------------------------------------------ tamanho da fonte */

const NIVEIS_FONTE = [87.5, 100, 112.5, 125, 140];
let nivelFonte = 1;

function aplicarFonte() {
  document.documentElement.style.fontSize = `${NIVEIS_FONTE[nivelFonte]}%`;
  try { localStorage.setItem('fonte', String(nivelFonte)); } catch { /* modo privado */ }
}

function mudarFonte(passo) {
  nivelFonte = Math.min(NIVEIS_FONTE.length - 1, Math.max(0, nivelFonte + passo));
  aplicarFonte();
  aviso(`Tamanho do texto: ${NIVEIS_FONTE[nivelFonte]}%`);
}

/* ------------------------------------------------------------- menu celular */

function configurarMenu() {
  const botao = document.getElementById('botao-menu');
  const menu = document.getElementById('menu-principal');
  if (!botao || !menu) return;

  botao.addEventListener('click', () => {
    const aberto = botao.getAttribute('aria-expanded') === 'true';
    botao.setAttribute('aria-expanded', String(!aberto));
    menu.dataset.aberto = String(!aberto);
    botao.querySelector('.sr-only').textContent = aberto ? 'Abrir menu' : 'Fechar menu';
  });

  // Fecha o menu ao escolher uma opção ou ao apertar Esc
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) {
      botao.setAttribute('aria-expanded', 'false');
      menu.dataset.aberto = 'false';
    }
  });
  document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && menu.dataset.aberto === 'true') {
      botao.setAttribute('aria-expanded', 'false');
      menu.dataset.aberto = 'false';
      botao.focus();
    }
  });
}

/* -------------------------------------------------------------- área da conta */

function atualizarConta() {
  const botao = document.getElementById('botao-conta');
  if (!botao) return;

  if (usuarioLogado()) {
    const nome = perfil()?.nome ?? 'Minha conta';
    botao.textContent = nome.split(' ')[0];
    botao.href = '#/painel';
    botao.setAttribute('aria-label', `Abrir painel de ${nome}`);
  } else {
    botao.textContent = 'Entrar';
    botao.href = '#/entrar';
    botao.setAttribute('aria-label', 'Entrar ou criar conta');
  }
}

/* -------------------------------------------------------------------- arranque */

async function iniciar() {
  // Marca a versão carregada: aparece no console (F12)
  window.__VERSAO__ = VERSAO;
  document.documentElement.dataset.versao = VERSAO;
  console.info('[Mapa Acessível] versão', VERSAO);

  // Diagnóstico rápido de bibliotecas locais
  if (!BIBLIOTECA_OK) {
    aviso('A biblioteca do Supabase não carregou (pasta vendor). O login não vai funcionar.', 'erro', 12000);
  }
  if (typeof window.L === 'undefined') {
    aviso('A biblioteca do mapa não carregou (vendor/leaflet.js).', 'erro', 12000);
  }

  // Preferências salvas
  let temaSalvo = 'claro';
  try {
    temaSalvo = localStorage.getItem('tema') ?? 'claro';
    nivelFonte = Number(localStorage.getItem('fonte') ?? 1);
  } catch { /* modo privado */ }
  aplicarTema(temaSalvo);
  aplicarFonte();

  configurarMenu();
  document.getElementById('botao-tema')?.addEventListener('click', alternarTema);
  document.getElementById('fonte-mais')?.addEventListener('click', () => mudarFonte(1));
  document.getElementById('fonte-menos')?.addEventListener('click', () => mudarFonte(-1));

  await iniciarSessao();
  atualizarConta();

  // Só redesenha a tela quando o usuário SAI (para as telas protegidas
  // mandarem de volta ao login). Login e renovação de token não recarregam
  // a tela, para não apagar um formulário em preenchimento.
  let ultimoUsuario = usuarioLogado()?.id ?? null;
  window.addEventListener('sessao-mudou', () => {
    atualizarConta();
    const atual = usuarioLogado()?.id ?? null;
    if (!atual && ultimoUsuario) renderizar();
    ultimoUsuario = atual;
  });

  iniciarRoteador();

  // Avisa a rede de segurança do index.html que a aplicação subiu
  window.__APP_OK__ = true;
}

iniciar().catch((erro) => {
  console.error(erro);
  aviso('Não foi possível iniciar o sistema. Verifique js/config.js.', 'erro', 10000);
});
