/**
 * entrar.js — login e criação de conta no mesmo lugar.
 * O modo (entrar / criar) é trocado por dois botões no topo do cartão.
 */
import { entrar, cadastrar, usuarioLogado } from '../sessao.js';
import { aviso, mensagemErro, definirTitulo, escapar } from '../ui.js';

export async function montar(container, { query }) {
  definirTitulo('Entrar');

  // Já logado? Vai direto para o painel.
  if (usuarioLogado()) {
    location.hash = '#/painel';
    return;
  }

  const voltar = query.get('voltar') ?? '#/painel';
  let modo = 'entrar';

  container.innerHTML = `
    <div class="container container--estreito">
      <div class="cartao">
        <h1 id="titulo-form">Entrar</h1>
        <p id="subtitulo-form">Use seu e-mail e senha para acessar o sistema.</p>

        <div class="grupo-opcoes" style="margin-bottom:1.25rem">
          <button type="button" class="botao botao--secundario" id="aba-entrar" aria-pressed="true">Entrar</button>
          <button type="button" class="botao botao--secundario" id="aba-criar" aria-pressed="false">Criar conta</button>
        </div>

        <form class="formulario" id="form-acesso" novalidate>
          <div class="campo campo--obrigatorio" id="campo-nome" hidden>
            <label for="nome">Nome completo</label>
            <input type="text" id="nome" name="nome" autocomplete="name" minlength="2" maxlength="80">
            <p class="ajuda">Como você quer aparecer nas ocorrências.</p>
          </div>

          <div class="campo campo--obrigatorio">
            <label for="email">E-mail</label>
            <input type="email" id="email" name="email" autocomplete="email" required>
          </div>

          <div class="campo campo--obrigatorio">
            <label for="senha">Senha</label>
            <input type="password" id="senha" name="senha" autocomplete="current-password"
                   minlength="6" required aria-describedby="ajuda-senha">
            <p class="ajuda" id="ajuda-senha">Mínimo de 6 caracteres.</p>
          </div>

          <p class="erro-campo" id="erro-form" role="alert" hidden></p>

          <button type="submit" class="botao botao--largo" id="botao-enviar">Entrar</button>
        </form>

        <p class="ajuda" style="margin-top:1.25rem">
          Ao entrar, seu nome e e-mail são guardados apenas para identificar suas ocorrências
          (Lei nº 13.146/2015 e LGPD).
        </p>
      </div>
    </div>
  `;

  const form = container.querySelector('#form-acesso');
  const campoNome = container.querySelector('#campo-nome');
  const erroForm = container.querySelector('#erro-form');
  const botaoEnviar = container.querySelector('#botao-enviar');
  const titulo = container.querySelector('#titulo-form');
  const subtitulo = container.querySelector('#subtitulo-form');
  const abaEntrar = container.querySelector('#aba-entrar');
  const abaCriar = container.querySelector('#aba-criar');

  function trocarModo(novo) {
    modo = novo;
    const criar = modo === 'criar';
    campoNome.hidden = !criar;
    titulo.textContent = criar ? 'Criar conta' : 'Entrar';
    subtitulo.textContent = criar
      ? 'Leva menos de um minuto e permite cadastrar ocorrências.'
      : 'Use seu e-mail e senha para acessar o sistema.';
    botaoEnviar.textContent = criar ? 'Criar conta e entrar' : 'Entrar';
    abaEntrar.setAttribute('aria-pressed', String(!criar));
    abaCriar.setAttribute('aria-pressed', String(criar));
    erroForm.hidden = true;
  }

  abaEntrar.addEventListener('click', () => trocarModo('entrar'));
  abaCriar.addEventListener('click', () => trocarModo('criar'));

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    erroForm.hidden = true;
    erroForm.classList.remove('sucesso-campo');

    const email = form.email.value.trim();
    const senha = form.senha.value;
    const nome = form.nome?.value.trim() ?? '';

    if (!email.includes('@')) {
      erroForm.textContent = 'Digite um e-mail válido.';
      erroForm.hidden = false;
      form.email.focus();
      return;
    }
    if (senha.length < 6) {
      erroForm.textContent = 'A senha precisa ter pelo menos 6 caracteres.';
      erroForm.hidden = false;
      form.senha.focus();
      return;
    }
    if (modo === 'criar' && nome.length < 2) {
      erroForm.textContent = 'Digite seu nome (pelo menos 2 letras).';
      erroForm.hidden = false;
      form.nome.focus();
      return;
    }

    botaoEnviar.disabled = true;
    botaoEnviar.textContent = 'Aguarde…';

    try {
      if (modo === 'criar') {
        const resultado = await cadastrar(nome, email, senha);

        if (resultado?.precisaConfirmarEmail) {
          // Não é erro: o e-mail de confirmação foi enviado.
          trocarModo('entrar');           // volta para o modo login (limpa a caixa)
          erroForm.classList.add('sucesso-campo');
          erroForm.innerHTML =
            'Conta criada! Enviamos um link de confirmação para <strong>' +
            escapar(email) + '</strong>. Abra o e-mail, confirme e depois clique em "Entrar".';
          erroForm.hidden = false;
          form.email.value = email;
          aviso('Conta criada! Confirme o e-mail para entrar.', 'sucesso', 7000);
          return;
        }

        aviso('Conta criada! Bem-vindo(a).', 'sucesso');
      } else {
        await entrar(email, senha);
        aviso('Bem-vindo(a) de volta!', 'sucesso');
      }

      location.hash = voltar.startsWith('#') ? voltar : '#/painel';
    } catch (erro) {
      erroForm.classList.remove('sucesso-campo');
      erroForm.textContent = mensagemErro(erro);
      erroForm.hidden = false;
    } finally {
      botaoEnviar.disabled = false;
      botaoEnviar.textContent = modo === 'criar' ? 'Criar conta e entrar' : 'Entrar';
    }
  });
}
