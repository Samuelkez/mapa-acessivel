/**
 * cadastrar.js — formulário de nova ocorrência.
 * Inclui: foto (comprimida no navegador), localização pelo GPS ou clique no mapa.
 */
import {
  criarOcorrencia, atualizarOcorrencia, obterOcorrencia, listarCategorias
} from '../dados.js';
import { criarMapa } from '../mapa.js';
import { idUsuario } from '../sessao.js';
import { CONFIG } from '../config.js';
import { escapar, definirTitulo, aviso, mensagemErro, ROTULOS_PUBLICO,
         obterLocalizacao, mensagemLocalizacao } from '../ui.js';

let mapaEscolha = null;
let marcador = null;
let coordenadas = null;
let arquivoFoto = null;
let fotoAtual = null;   // foto já salva (modo edição)
let idEdicao = null;    // preenchido quando a tela é aberta com ?editar=

export async function montar(container, { query } = {}) {
  definirTitulo('Reportar ocorrência');

  idEdicao = query?.get('editar') ?? null;
  let ocorrencia = null;

  if (idEdicao) {
    ocorrencia = await obterOcorrencia(idEdicao);
    const podeEditar =
      ocorrencia && ocorrencia.autor_id === idUsuario() && ocorrencia.status === 'pendente';

    if (!podeEditar) {
      aviso('Só é possível editar ocorrências próprias que ainda estejam pendentes.', 'erro', 6000);
      location.hash = '#/lista';
      return;
    }
    fotoAtual = ocorrencia.foto_url ?? null;
  }

  container.innerHTML = `
    <div class="container container--estreito">
      <h1>${idEdicao ? 'Editar ocorrência' : 'Cadastrar barreira ou ponto acessível'}</h1>
      <p class="ajuda">
        Quanto mais detalhes, mais fácil para outra pessoa encontrar o local.
        Campos com <strong>*</strong> são obrigatórios.
      </p>

      <form class="formulario cartao" id="form-ocorrencia" novalidate>

        <div class="campo campo--obrigatorio">
          <label for="titulo">Título</label>
          <input type="text" id="titulo" maxlength="120" required
                 placeholder="Ex.: Calçada quebrada em frente à escola">
          <p class="ajuda">Um resumo curto do problema.</p>
        </div>

        <div class="campo campo--obrigatorio">
          <label for="referencia">Local / referência</label>
          <input type="text" id="referencia" maxlength="160" required
                 placeholder="Ex.: Rua X, em frente ao Mercado Y">
          <p class="ajuda">Um ponto de referência que ajude a identificar o local.</p>
        </div>

        <div class="campo campo--obrigatorio">
          <label for="descricao">Descrição detalhada</label>
          <textarea id="descricao" maxlength="2000" required
                    placeholder="Descreva o problema, o risco que oferece e desde quando existe."></textarea>
        </div>

        <div class="grade-2">
          <div class="campo campo--obrigatorio">
            <label for="categoria">Categoria</label>
            <select id="categoria" required>
              <option value="">Selecione…</option>
            </select>
          </div>

          <div class="campo">
            <label for="foto">Foto (opcional)</label>
            <input type="file" id="foto" accept="image/*" capture="environment">
          </div>
        </div>

        <div id="previa" hidden>
          <img class="previa-foto" id="previa-img" alt="Pré-visualização da foto escolhida">
          <div class="linha-acoes">
            <button type="button" class="botao botao--secundario" id="remover-foto">
              Remover foto
            </button>
          </div>
        </div>

        <fieldset class="grupo-opcoes">
          <legend>Quem é afetado por esta barreira?</legend>
          ${Object.entries(ROTULOS_PUBLICO)
            .map(
              ([valor, rotulo]) => `
            <label class="opcao">
              <input type="checkbox" class="publico" value="${valor}">
              ${escapar(rotulo)}
            </label>`
            )
            .join('')}
        </fieldset>

        <div class="campo campo--obrigatorio">
          <label>Localização no mapa</label>
          <p class="ajuda">Clique no mapa para marcar o ponto exato ou use o botão abaixo.</p>
          <div id="mapa-escolha" style="height:300px;border-radius:14px;border:1px solid var(--borda)"></div>
          <div class="linha-acoes">
            <button type="button" class="botao botao--secundario" id="usar-localizacao">
              Usar minha localização
            </button>
            <span id="texto-coordenadas" class="ajuda" aria-live="polite">Nenhum ponto marcado ainda.</span>
          </div>
        </div>

        <p class="erro-campo" id="erro-form" role="alert" hidden></p>

        <button type="submit" class="botao botao--largo" id="botao-enviar">
          ${idEdicao ? 'Salvar alterações' : 'Enviar ocorrência'}
        </button>

        ${idEdicao ? `<p style="text-align:center;margin:0">
          <a href="#/ocorrencia/${idEdicao}">Cancelar e voltar</a>
        </p>` : ''}
      </form>
    </div>
  `;

  // Categorias
  try {
    const categorias = await listarCategorias();
    const seletor = container.querySelector('#categoria');
    if (!seletor) return;   // a tela já foi trocada

    seletor.insertAdjacentHTML(
      'beforeend',
      categorias.map((c) => `<option value="${c.id}">${escapar(c.nome)}</option>`).join('')
    );
  } catch (erro) {
    aviso(mensagemErro(erro), 'erro');
  }

  if (!container.querySelector('#form-ocorrencia')) return;   // tela trocada

  // Modo edição: preenche o formulário com os dados já salvos
  if (ocorrencia) {
    container.querySelector('#titulo').value = ocorrencia.titulo;
    container.querySelector('#referencia').value = ocorrencia.referencia;
    container.querySelector('#descricao').value = ocorrencia.descricao;
    container.querySelector('#categoria').value = String(ocorrencia.categoria_id);

    for (const valor of ocorrencia.publico ?? []) {
      const caixa = container.querySelector(`.publico[value="${valor}"]`);
      if (caixa) caixa.checked = true;
    }

    if (ocorrencia.foto_url) mostrarPrevia(container, ocorrencia.foto_url);
  }

  iniciarMapa(container, ocorrencia);
  configurarFoto(container);
  configurarLocalizacao(container);
  configurarEnvio(container);
}

function mostrarPrevia(container, url) {
  container.querySelector('#previa-img').src = url;
  container.querySelector('#previa').hidden = false;
}

/* ----------------------------------------------------------------- mapa */

function iniciarMapa(container, ocorrencia) {
  const inicio = ocorrencia
    ? { lat: ocorrencia.latitude, lng: ocorrencia.longitude, zoom: 17 }
    : CONFIG.CENTRO;

  mapaEscolha = criarMapa('mapa-escolha', inicio);

  mapaEscolha.on('click', (evento) => {
    definirPonto(container, evento.latlng.lat, evento.latlng.lng);
  });

  if (ocorrencia) definirPonto(container, ocorrencia.latitude, ocorrencia.longitude);

  setTimeout(() => mapaEscolha?.invalidateSize(), 200);
}

function definirPonto(container, lat, lng) {
  coordenadas = { lat, lng };
  const L = window.L;

  if (!marcador) {
    marcador = L.marker([lat, lng], { draggable: true }).addTo(mapaEscolha);
    marcador.on('dragend', () => {
      const posicao = marcador.getLatLng();
      definirPonto(container, posicao.lat, posicao.lng);
    });
  } else {
    marcador.setLatLng([lat, lng]);
  }

  mapaEscolha.setView([lat, lng], 17);
  container.querySelector('#texto-coordenadas').textContent =
    `Ponto marcado: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

function configurarLocalizacao(container) {
  const botao = container.querySelector('#usar-localizacao');

  botao.addEventListener('click', async () => {
    botao.disabled = true;
    botao.textContent = 'Obtendo…';

    try {
      // No cadastro o ponto precisa ser exato: não aceitamos estimativa por IP.
      const { lat, lng } = await obterLocalizacao({ aproximada: false });
      definirPonto(container, lat, lng);
      aviso('Localização capturada. Confira se o ponto está correto.', 'sucesso');
    } catch (erro) {
      console.warn('Geolocalização falhou:', erro?.code, erro?.message);
      aviso(mensagemLocalizacao(erro) + ' Você pode marcar o ponto no mapa.', 'erro', 9000);
    } finally {
      botao.disabled = false;
      botao.textContent = 'Usar minha localização';
    }
  });
}

/* ----------------------------------------------------------------- foto */

function configurarFoto(container) {
  const entrada = container.querySelector('#foto');
  const previa = container.querySelector('#previa');
  const imagem = container.querySelector('#previa-img');

  entrada.addEventListener('change', async () => {
    const arquivo = entrada.files?.[0];
    if (!arquivo) {
      arquivoFoto = null;
      if (!fotoAtual) previa.hidden = true;
      return;
    }

    if (!arquivo.type.startsWith('image/')) {
      aviso('Escolha um arquivo de imagem.', 'erro');
      entrada.value = '';
      return;
    }

    try {
      arquivoFoto = await comprimirImagem(arquivo);
      imagem.src = URL.createObjectURL(arquivoFoto);
      previa.hidden = false;
    } catch {
      arquivoFoto = arquivo;
      imagem.src = URL.createObjectURL(arquivo);
      previa.hidden = false;
    }
  });

  // Permite apagar a foto de uma ocorrência já salva
  container.querySelector('#remover-foto').addEventListener('click', () => {
    arquivoFoto = null;
    fotoAtual = null;
    entrada.value = '';
    previa.hidden = true;
    aviso('A foto será removida ao salvar.');
  });
}

/** Reduz a foto para no máximo 1280 px, o que deixa o envio rápido. */
async function comprimirImagem(arquivo) {
  const bitmap = await createImageBitmap(arquivo);
  const maiorLado = Math.max(bitmap.width, bitmap.height);
  const escala = Math.min(1, 1280 / maiorLado);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * escala);
  canvas.height = Math.round(bitmap.height * escala);

  const contexto = canvas.getContext('2d');
  contexto.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  const blob = await new Promise((resolver) => canvas.toBlob(resolver, 'image/jpeg', 0.82));
  if (!blob) return arquivo;

  return new File([blob], 'foto.jpg', { type: 'image/jpeg' });
}

/* ----------------------------------------------------------------- envio */

function configurarEnvio(container) {
  const form = container.querySelector('#form-ocorrencia');
  const erroForm = container.querySelector('#erro-form');
  const botao = container.querySelector('#botao-enviar');

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    erroForm.hidden = true;

    const titulo = form.querySelector('#titulo').value.trim();
    const referencia = form.querySelector('#referencia').value.trim();
    const descricao = form.querySelector('#descricao').value.trim();
    const categoriaId = form.querySelector('#categoria').value;
    const publico = [...container.querySelectorAll('.publico:checked')].map((c) => c.value);

    if (titulo.length < 5) return mostrarErro(erroForm, 'O título precisa ter pelo menos 5 caracteres.', form.querySelector('#titulo'));
    if (referencia.length < 3) return mostrarErro(erroForm, 'Informe um ponto de referência.', form.querySelector('#referencia'));
    if (descricao.length < 20) return mostrarErro(erroForm, 'Descreva o problema com pelo menos 20 caracteres.', form.querySelector('#descricao'));
    if (!categoriaId) return mostrarErro(erroForm, 'Escolha uma categoria.', form.querySelector('#categoria'));
    if (!coordenadas) return mostrarErro(erroForm, 'Marque a localização no mapa (ou use "Usar minha localização").', null);

    botao.disabled = true;
    botao.textContent = 'Enviando…';

    const dados = {
      titulo,
      referencia,
      descricao,
      categoria_id: categoriaId,
      publico,
      latitude: coordenadas.lat,
      longitude: coordenadas.lng
    };

    try {
      if (idEdicao) {
        const { erroFoto } = await atualizarOcorrencia(
          idEdicao,
          { ...dados, foto_url: fotoAtual },
          arquivoFoto
        );

        if (erroFoto) aviso('Alterações salvas, mas a nova foto não foi enviada.', 'erro', 6000);
        else aviso('Ocorrência atualizada.', 'sucesso');

        location.hash = `#/ocorrencia/${idEdicao}`;
      } else {
        const { id, erroFoto } = await criarOcorrencia(dados, arquivoFoto);

        if (erroFoto) {
          aviso('Ocorrência salva, mas a foto não foi enviada.', 'erro', 6000);
        } else {
          aviso('Ocorrência cadastrada! Obrigado por colaborar.', 'sucesso');
        }

        location.hash = `#/ocorrencia/${id}`;
      }
    } catch (erro) {
      mostrarErro(erroForm, mensagemErro(erro), null);
    } finally {
      botao.disabled = false;
      botao.textContent = idEdicao ? 'Salvar alterações' : 'Enviar ocorrência';
    }
  });
}

function mostrarErro(elemento, texto, campo) {
  elemento.textContent = texto;
  elemento.hidden = false;
  if (campo) {
    campo.setAttribute('aria-invalid', 'true');
    campo.focus();
  }
}

export function desmontar() {
  if (mapaEscolha) {
    mapaEscolha.remove();
  }
  mapaEscolha = null;
  marcador = null;
  coordenadas = null;
  arquivoFoto = null;
  fotoAtual = null;
  idEdicao = null;
}
