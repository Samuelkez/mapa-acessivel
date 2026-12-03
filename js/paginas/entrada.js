/**
 * entrada.js — tela inicial (a primeira que o visitante vê).
 * Elemento visual central: duas pessoas caminhando lado a lado.
 */
import { usuarioLogado } from '../sessao.js';
import { definirTitulo } from '../ui.js';

export function montar(container) {
  definirTitulo('Início');

  const logado = usuarioLogado();
  const destino = logado ? '#/painel' : '#/entrar';

  container.innerHTML = `
    <section class="entrada">
      <div>
        <div class="entrada__icone" aria-hidden="true">♿</div>

        <h1>Mapa Colaborativo<br>de Barreiras Acessíveis</h1>

        <div class="entrada__ilustracao" role="img"
             aria-label="Uma pessoa em cadeira de rodas e outra pessoa com bengala caminhando lado a lado">
          <span aria-hidden="true">🧑‍🦽</span><span aria-hidden="true">🚶</span>
        </div>

        <p class="entrada__resumo">
          Um mapa feito por quem vive a cidade. Registre calçadas quebradas, rampas,
          semáforos sem sinal sonoro e outros obstáculos — e encontre também os pontos
          que já são acessíveis.
        </p>

        <a class="botao" href="${destino}">${logado ? 'Ir para o painel' : 'Entrar'}</a>

        <p class="entrada__resumo" style="margin-top:1.5rem;font-size:.85rem">
          Acessibilidade é seguir lado a lado.
        </p>
      </div>
    </section>
  `;
}
