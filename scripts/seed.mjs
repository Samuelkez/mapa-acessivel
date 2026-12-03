/**
 * seed.mjs — popula o banco com dados de DEMONSTRAÇÃO.
 *
 * ATENÇÃO: os registros criados aqui são fictícios, apenas para o mapa não
 * ficar vazio durante os testes e a apresentação. Não são resultados de pesquisa.
 *
 * Como usar (no PowerShell, dentro da pasta do projeto):
 *   $env:SUPABASE_URL="https://SEU-PROJETO.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE="sua-chave-service-role"
 *   node scripts/seed.mjs
 *
 * A chave service_role ignora as regras de segurança: use só aqui, no seu
 * computador. Nunca a coloque em js/config.js nem no GitHub.
 */

const URL_BASE = process.env.SUPABASE_URL;
const CHAVE = process.env.SUPABASE_SERVICE_ROLE;

if (!URL_BASE || !CHAVE) {
  console.error('Faltam as variáveis SUPABASE_URL e SUPABASE_SERVICE_ROLE.');
  process.exit(1);
}

async function api(caminho, opcoes = {}) {
  const resposta = await fetch(`${URL_BASE}${caminho}`, {
    ...opcoes,
    headers: {
      apikey: CHAVE,
      Authorization: `Bearer ${CHAVE}`,
      'Content-Type': 'application/json',
      ...(opcoes.headers ?? {})
    }
  });
  const texto = await resposta.text();
  const dados = texto ? JSON.parse(texto) : null;
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}: ${texto}`);
  return dados;
}

const USUARIOS = [
  { email: 'demo@mapaacessivel.test', senha: 'demo123456', nome: 'Usuário Demo' },
  { email: 'maria@mapaacessivel.test', senha: 'demo123456', nome: 'Maria Santos' },
  { email: 'joao@mapaacessivel.test', senha: 'demo123456', nome: 'João Silva' }
];

async function garantirUsuario(usuario) {
  try {
    const criado = await api('/auth/v1/admin/users', {
      method: 'POST',
      body: JSON.stringify({
        email: usuario.email,
        password: usuario.senha,
        email_confirm: true,
        user_metadata: { nome: usuario.nome }
      })
    });
    console.log(`  + usuário criado: ${usuario.nome}`);
    return criado.id;
  } catch (erro) {
    if (!String(erro.message).includes('already been registered')) throw erro;

    const lista = await api('/auth/v1/admin/users?page=1&per_page=200');
    const existente = lista.users.find((u) => u.email === usuario.email);
    if (!existente) throw erro;
    console.log(`  = usuário já existia: ${usuario.nome}`);
    return existente.id;
  }
}

function deslocar(lat, lng, dLat, dLng) {
  return { latitude: Number((lat + dLat).toFixed(6)), longitude: Number((lng + dLng).toFixed(6)) };
}

const CENTRO = { lat: -4.4850148, lng: -42.1095161 };

const OCORRENCIAS = [
  {
    titulo: 'Calçada quebrada na Rua das Flores',
    slug: 'calcada_irregular',
    status: 'pendente',
    referencia: 'Rua das Flores, em frente à padaria',
    descricao:
      'A calçada tem buracos e desníveis de aproximadamente 10 cm em um trecho de 15 metros. ' +
      'Cadeirantes e pessoas com carrinho de bebê precisam desviar pela rua.',
    publico: ['motora', 'visual'],
    autor: 0,
    posicao: [0.0009, -0.0011]
  },
  {
    titulo: 'Rampa quebrada na entrada da escola',
    slug: 'rampa_quebrada',
    status: 'pendente',
    referencia: 'Escola municipal, portão lateral',
    descricao:
      'A rampa de acesso perdeu parte do piso e não tem corrimão. Com chuva, fica escorregadia.',
    publico: ['motora'],
    autor: 1,
    posicao: [-0.0013, 0.0007]
  },
  {
    titulo: 'Semáforo sem sinal sonoro no centro',
    slug: 'semaforo',
    status: 'em_analise',
    referencia: 'Cruzamento da avenida principal com a praça',
    descricao:
      'O semáforo de pedestres não emite sinal sonoro nem vibração, o que impede a travessia segura ' +
      'por pessoas com deficiência visual.',
    publico: ['visual'],
    autor: 2,
    posicao: [0.0004, 0.0014]
  },
  {
    titulo: 'Banheiro adaptado na praça central',
    slug: 'banheiro_adaptado',
    status: 'resolvido',
    referencia: 'Praça central, ao lado do coreto',
    descricao:
      'Banheiro público com barras de apoio, porta larga e pia rebaixada. Ponto de referência acessível ' +
      'para quem visita a praça.',
    publico: ['motora'],
    autor: 1,
    posicao: [-0.0006, -0.0005]
  },
  {
    titulo: 'Piso tátil interrompido na calçada',
    slug: 'piso_tatil',
    status: 'pendente',
    referencia: 'Avenida central, próximo ao banco',
    descricao:
      'O piso tátil termina antes da esquina e não há sinalização sonora no local. ' +
      'A faixa está obstruída por uma banca de jornal.',
    publico: ['visual'],
    autor: 0,
    posicao: [0.0012, 0.0009]
  },
  {
    titulo: 'Vaga reservada sem sinalização',
    slug: 'falta_acessibilidade',
    status: 'em_andamento',
    referencia: 'Estacionamento em frente ao mercado',
    descricao:
      'A vaga reservada existe no chão, mas a placa foi removida e carros comuns ocupam o espaço ' +
      'diariamente.',
    publico: ['motora'],
    autor: 2,
    posicao: [-0.0018, 0.0016]
  }
];

async function principal() {
  console.log('1) Criando usuários de demonstração…');
  const ids = [];
  for (const usuario of USUARIOS) ids.push(await garantirUsuario(usuario));

  console.log('2) Lendo categorias…');
  const categorias = await api('/rest/v1/categorias?select=id,slug');
  const porSlug = new Map(categorias.map((c) => [c.slug, c.id]));

  console.log('3) Inserindo ocorrências de demonstração…');
  for (const item of OCORRENCIAS) {
    const categoriaId = porSlug.get(item.slug);
    if (!categoriaId) {
      console.warn(`  ! categoria não encontrada: ${item.slug}`);
      continue;
    }

    const { latitude, longitude } = deslocar(CENTRO.lat, CENTRO.lng, ...item.posicao);

    await api('/rest/v1/ocorrencias', {
      method: 'POST',
      body: JSON.stringify({
        titulo: item.titulo,
        categoria_id: categoriaId,
        status: item.status,
        descricao: item.descricao,
        referencia: item.referencia,
        latitude,
        longitude,
        publico: item.publico,
        autor_id: ids[item.autor]
      })
    });

    console.log(`  + ${item.titulo}`);
  }

  console.log('\nPronto! Abra o site e veja os pontos no mapa.');
  console.log('Para virar moderador, rode no SQL Editor:');
  console.log(`  update perfis set papel = 'moderador' where id = '${ids[0]}';`);
}

principal().catch((erro) => {
  console.error('\nFalhou:', erro.message);
  process.exit(1);
});
