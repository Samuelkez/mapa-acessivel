/**
 * ui.js — pequenos utilitários usados por todas as telas.
 * Aqui ficam os rótulos em português, a formatação de datas,
 * os "chips" de status e as mensagens para o usuário.
 */

export const ROTULOS_STATUS = {
  pendente: 'Pendente',
  em_analise: 'Em análise',
  em_andamento: 'Em andamento',
  resolvido: 'Resolvido',
  cancelado: 'Cancelado'
};

export const ROTULOS_PUBLICO = {
  visual: 'Visual',
  auditiva: 'Auditiva',
  motora: 'Motora',
  intelectual: 'Intelectual'
};

/** Escapa texto vindo do banco antes de colocar no HTML (evita injeção). */
export function escapar(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** 2026-01-14T13:00:00Z → 14/01/2026 */
export function dataCurta(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR');
}

/** 2026-01-14T13:00:00Z → 14/01/2026 às 10:00 */
export function dataHora(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

export function chipStatus(status) {
  const rotulo = ROTULOS_STATUS[status] ?? status;
  return `<span class="chip chip--${escapar(status)}">${escapar(rotulo)}</span>`;
}

export function chipCategoria(ocorrencia) {
  return `<span class="chip chip--categoria">${escapar(ocorrencia.categoria_nome)}</span>`;
}

export function rotulosPublico(lista) {
  if (!lista || lista.length === 0) return 'Não informado';
  return lista.map((p) => ROTULOS_PUBLICO[p] ?? p).join(', ');
}

let temporizadorAviso = null;

/** Mostra uma mensagem flutuante que também é lida por leitores de tela. */
export function aviso(mensagem, tipo = '', duracao = 4500) {
  const caixa = document.getElementById('aviso');
  if (!caixa) return;
  caixa.textContent = mensagem;
  caixa.className = 'aviso' + (tipo ? ` aviso--${tipo}` : '');
  caixa.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { caixa.hidden = true; }, duracao);
}

/** Converte erros técnicos em frases que o usuário entende. */
export function mensagemErro(erro) {
  const texto = String(erro?.message ?? erro ?? 'Erro desconhecido');
  if (texto.includes('Invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (texto.includes('already registered')) return 'Este e-mail já está cadastrado. Tente entrar.';
  if (texto.includes('Password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (texto.includes('duplicate key') && texto.includes('apoios')) return 'Você já apoiou esta ocorrência.';
  if (texto.includes('Failed to fetch') || texto.includes('NetworkError')) {
    return 'Não foi possível falar com o servidor. Verifique sua internet.';
  }
  if (texto.includes('Sistema ainda não configurado')) return texto;
  return `Algo deu errado: ${texto}`;
}

export function irPara(rota) {
  window.location.hash = rota;
}

/** Bloco padrão para listas vazias. */
export function blocoVazio(titulo, texto, acao = '') {
  return `
    <div class="vazio cartao">
      <p><strong>${escapar(titulo)}</strong></p>
      <p>${escapar(texto)}</p>
      ${acao}
    </div>`;
}

/** Define o título do documento (usado pelo roteador). */
export function definirTitulo(texto) {
  document.title = `${texto} · Mapa Colaborativo de Barreiras Acessíveis`;
}

/**
 * Obtém a localização do usuário em três níveis.
 *
 * Por que três: com "alta precisão" o navegador tenta o GPS, que em
 * computadores sem GPS pode simplesmente expirar; a segunda tentativa usa a
 * localização aproximada do sistema (Wi-Fi). Se nem o sistema operacional
 * fornecer a posição — caso comum no Windows com os serviços de localização
 * desligados —, resta a estimativa por endereço IP, que acerta a cidade.
 *
 * @param {{aproximada?: boolean}} opcoes `aproximada: false` desliga o IP
 *   (usado no cadastro, onde o ponto precisa ser exato).
 * @returns {Promise<{lat:number, lng:number, precisao:number, fonte:string, cidade?:string}>}
 */
export async function obterLocalizacao({ aproximada = true } = {}) {
  if (!navigator.geolocation) throw new Error('SEM_SUPORTE');
  if (window.isSecureContext === false) throw new Error('SEM_HTTPS');

  let permissao = 'desconhecida';
  try {
    const status = await navigator.permissions.query({ name: 'geolocation' });
    permissao = status.state; // 'granted' | 'prompt' | 'denied'
  } catch { /* navegador sem a API de permissões */ }

  const pedir = (opcoes) => new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, opcoes);
  });

  const converter = (posicao, fonte) => ({
    lat: posicao.coords.latitude,
    lng: posicao.coords.longitude,
    precisao: posicao.coords.accuracy,
    fonte
  });

  try {
    return converter(await pedir({ enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }), 'gps');
  } catch (primeiro) {
    if (primeiro?.code === 1) throw new Error('PERMISSAO');

    try {
      return converter(await pedir({ enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }), 'rede');
    } catch (segundo) {
      if (aproximada) {
        const porIp = await localizacaoPorIp();
        if (porIp) return porIp;
      }
      segundo.permissao = permissao;
      throw segundo;
    }
  }
}

/**
 * Provedores de estimativa por IP, em ordem de preferência.
 * Usamos vários porque serviços gratuitos impõem limite de requisições e
 * podem responder 429 (bloqueio temporário) sem aviso.
 */
const PROVEDORES_IP = [
  {
    url: 'https://ipinfo.io/json',
    ler: (d) => {
      if (!d.loc) return null;
      const [lat, lng] = String(d.loc).split(',').map(Number);
      return { lat, lng, cidade: d.city };
    }
  },
  {
    url: 'https://freeipapi.com/api/json',
    ler: (d) => (typeof d.latitude === 'number'
      ? { lat: d.latitude, lng: d.longitude, cidade: d.cityName }
      : null)
  },
  {
    url: 'https://ipwho.is/',
    ler: (d) => (d.success
      ? { lat: d.latitude, lng: d.longitude, cidade: d.city }
      : null)
  },
  {
    url: 'https://get.geojs.io/v1/ip/geo.json',
    ler: (d) => (d.latitude
      ? { lat: Number(d.latitude), lng: Number(d.longitude), cidade: d.city }
      : null)
  }
];

/** Estimativa grosseira pela rede (acerta a cidade, não a rua). */
async function localizacaoPorIp() {
  // Guarda o resultado por 30 minutos: evita repetir chamadas e bater no limite.
  try {
    const guardado = sessionStorage.getItem('localizacao-ip');
    if (guardado) {
      const { quando, dados } = JSON.parse(guardado);
      if (Date.now() - quando < 30 * 60 * 1000) {
        return { ...dados, precisao: 15000, fonte: 'ip' };
      }
    }
  } catch { /* sessionStorage indisponível */ }

  for (const provedor of PROVEDORES_IP) {
    try {
      const controle = new AbortController();
      const limite = setTimeout(() => controle.abort(), 4000);

      const resposta = await fetch(provedor.url, { signal: controle.signal, cache: 'no-store' });
      clearTimeout(limite);
      if (!resposta.ok) continue;

      const dados = provedor.ler(await resposta.json());
      if (!dados || !Number.isFinite(dados.lat) || !Number.isFinite(dados.lng)) continue;

      try {
        sessionStorage.setItem('localizacao-ip', JSON.stringify({ quando: Date.now(), dados }));
      } catch { /* modo privado */ }

      return { ...dados, precisao: 15000, fonte: 'ip' };
    } catch {
      // provedor fora do ar ou lento: tenta o próximo
    }
  }

  return null;
}

/** Traduz o erro de geolocalização para uma frase útil. */
export function mensagemLocalizacao(erro) {
  const codigo = String(erro?.message ?? '');
  if (codigo === 'SEM_SUPORTE') return 'Seu navegador não oferece localização.';
  if (codigo === 'SEM_HTTPS') {
    return 'A localização só funciona em endereços https:// ou em localhost.';
  }
  if (codigo === 'PERMISSAO') {
    return 'Permissão negada. Libere a localização no ícone de cadeado do navegador.';
  }
  if (erro?.code === 2 || erro?.code === 3) {
    const base = erro?.permissao === 'granted'
      ? 'O navegador tem permissão, mas o sistema não está informando a posição.'
      : 'Não foi possível obter a posição do aparelho.';
    return `${base} No Windows, ative Configurações › Privacidade e segurança › Localização.`;
  }
  return 'Não foi possível obter sua localização.';
}
