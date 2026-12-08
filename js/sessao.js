/**
 * sessao.js — login, cadastro, logout e perfil do usuário.
 *
 * O Supabase Auth guarda a sessão no navegador e a renova sozinho.
 * Este módulo mantém uma cópia em memória para as telas consultarem
 * sem esperar resposta do servidor a cada clique.
 */
import { supabase, CONFIGURADO } from './cliente.js';

let sessaoAtual = null;
let perfilAtual = null;

export function usuarioLogado() {
  return sessaoAtual?.user ?? null;
}

export function idUsuario() {
  return usuarioLogado()?.id ?? null;
}

export function perfil() {
  return perfilAtual;
}

export function ehModerador() {
  return perfilAtual?.papel === 'moderador' || perfilAtual?.papel === 'admin';
}

/** Carrega a sessão salva e passa a escutar mudanças de login. */
export async function iniciarSessao() {
  if (!CONFIGURADO) return;

  // Se a rede ou um bloqueador impedir a resposta, seguimos sem sessão em vez
  // de deixar a tela presa em "Carregando…".
  const resposta = await Promise.race([
    supabase.auth.getSession(),
    new Promise((resolver) => setTimeout(() => resolver({ data: { session: null } }), 6000))
  ]);

  sessaoAtual = resposta?.data?.session ?? null;
  if (sessaoAtual) await carregarPerfil();

  supabase.auth.onAuthStateChange((_evento, novaSessao) => {
    sessaoAtual = novaSessao;
    if (!novaSessao) perfilAtual = null;
    window.dispatchEvent(new CustomEvent('sessao-mudou'));
    if (novaSessao) carregarPerfil();
  });
}

export async function carregarPerfil() {
  const id = idUsuario();
  if (!id) { perfilAtual = null; return null; }

  const { data, error } = await supabase
    .from('perfis')
    .select('id, nome, avatar_url, papel')
    .eq('id', id)
    .maybeSingle();

  if (!error && data) {
    perfilAtual = data;
    // Avisa o cabeçalho que o nome do usuário já pode ser exibido
    window.dispatchEvent(new CustomEvent('sessao-mudou'));
  }
  return perfilAtual;
}

export async function entrar(email, senha) {
  if (!CONFIGURADO) throw new Error('Sistema ainda não configurado: preencha js/config.js.');
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) throw error;
  await carregarPerfil();
}

export async function cadastrar(nome, email, senha) {
  if (!CONFIGURADO) throw new Error('Sistema ainda não configurado: preencha js/config.js.');

  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: { data: { nome } }
  });
  if (error) throw error;

  // Com "Confirmar e-mail" ligado no Supabase, o cadastro NÃO devolve sessão.
  // Isso não é erro: é um passo a mais. A tela avisa e espera a confirmação.
  if (!data.session) {
    const login = await supabase.auth.signInWithPassword({ email, password: senha });
    if (login.error) {
      return { precisaConfirmarEmail: true };
    }
  }

  await carregarPerfil();
  return { precisaConfirmarEmail: false };
}

export async function sair() {
  await supabase.auth.signOut();
  perfilAtual = null;
  sessaoAtual = null;
}

/**
 * Se não houver usuário logado, manda para a tela de entrada
 * e guarda a rota de origem para voltar depois do login.
 */
export function exigirLogin(rotaAtual) {
  if (usuarioLogado()) return true;
  window.location.hash = `#/entrar?voltar=${encodeURIComponent(rotaAtual)}`;
  return false;
}
