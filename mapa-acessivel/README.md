# Mapa Colaborativo de Barreiras Acessíveis

Sistema web colaborativo que registra, em um mapa, barreiras e pontos de
acessibilidade urbana. Desenvolvido como Trabalho de Campo Orientado (TCO) do
Curso Técnico em Desenvolvimento de Sistemas — CETI Prof. Antonio dos Reis e
Silva, Boqueirão do Piauí – PI.

**Stack:** HTML + CSS + JavaScript puro (sem build) · Leaflet + OpenStreetMap ·
Supabase (banco, login e fotos) · Vercel (hospedagem).

---

## 1. O que o sistema faz

| Tela | Endereço | O que faz |
|---|---|---|
| Entrada | `#/` | Apresentação e botão de acesso |
| Entrar | `#/entrar` | Login e criação de conta |
| Painel | `#/painel` | Números, atalhos e minhas ocorrências |
| Mapa | `#/mapa` | Pontos coloridos por status + filtros |
| Lista | `#/lista` | Busca e filtros em cartões (alternativa ao mapa) |
| Detalhe | `#/ocorrencia/:id` | Foto, mapa, apoios, comentários, histórico |
| Cadastrar | `#/cadastrar` | Nova ocorrência com foto e localização |
| Rota | `#/rota` | Trajeto + barreiras no caminho |

---

## 2. Estrutura de pastas

```
mapa-acessivel/
├── index.html              ← única página (o resto é trocado pelo roteador)
├── css/
│   └── estilo.css          ← todo o visual, incluindo tema escuro e responsividade
├── js/
│   ├── app.js              ← ponto de entrada: tema, fonte, menu, arranque
│   ├── config.js           ← ÚNICO arquivo que você edita (chaves do Supabase)
│   ├── cliente.js          ← conexão com o Supabase
│   ├── sessao.js           ← login, cadastro, logout, perfil
│   ├── ui.js               ← rótulos, datas, chips, avisos
│   ├── dados.js            ← todas as consultas ao banco
│   ├── mapa.js             ← funções do Leaflet e cálculo de distância
│   ├── rotas.js            ← roteador (troca de telas pelo "#")
│   └── paginas/
│       ├── entrada.js
│       ├── entrar.js
│       ├── painel.js
│       ├── mapa.js
│       ├── lista.js
│       ├── ocorrencia.js
│       ├── cadastrar.js
│       └── rota.js
├── sql/
│   └── schema.sql          ← crie as tabelas colando este arquivo no Supabase
├── vendor/                 ← bibliotecas hospedadas no próprio projeto
│   ├── leaflet.js          ← mapa (não depende mais de CDN)
│   ├── leaflet.css
│   └── supabase.js         ← cliente do banco (evita bloqueio de terceiros)
├── scripts/
│   └── seed.mjs            ← (opcional) popula o banco com dados de demonstração
├── vercel.json
└── README.md
```

---

## 3. Passo a passo — colocar o sistema no ar

### Passo 1 — Criar o projeto no Supabase

1. Acesse <https://supabase.com> e clique em **Start your project**.
2. Entre com a conta do GitHub (ou e-mail).
3. Clique em **New project**.
4. Preencha:
   - **Name:** `mapa-acessivel`
   - **Database Password:** anote em um lugar seguro
   - **Region:** `South America (São Paulo)`
5. Clique em **Create new project** e espere cerca de 2 minutos.

### Passo 2 — Criar as tabelas

1. No menu da esquerda, clique em **SQL Editor**.
2. Clique em **New query**.
3. Abra o arquivo `sql/schema.sql`, copie **todo** o conteúdo e cole no editor.
4. Clique em **Run** (ou `Ctrl + Enter`).
5. Deve aparecer "Success. No rows returned". Se aparecer erro, copie a mensagem
   e me envie — não tente adivinhar.

> O script pode ser executado mais de uma vez sem quebrar nada.

### Passo 3 — Conectar o site ao banco

1. No Supabase, clique em **Settings** (engrenagem) → **API**.
2. Copie **Project URL** e **anon public**.
3. Abra `js/config.js` e substitua:

```js
SUPABASE_URL: 'COLE_AQUI_A_PROJECT_URL',
SUPABASE_ANON_KEY: 'COLE_AQUI_A_ANON_KEY',
```

> A chave `anon` é pública, pode ficar no código. **Nunca** use a `service_role`
> no front-end — ela ignora todas as regras de segurança.

### Passo 4 — Testar no seu computador

O site precisa ser aberto por um servidor, não com duplo clique no arquivo
(por causa dos módulos JavaScript).

**Opção A — com Python** (já instalado no seu computador):

```powershell
cd C:\dsh\tcc\mapa-acessivel
python -m http.server 5500
```

Depois abra <http://localhost:5500>.

**Opção B — com VS Code:** instale a extensão **Live Server**, clique com o
botão direito em `index.html` → **Open with Live Server**.

### Passo 5 — Criar sua conta e virar moderador

1. No site, clique em **Entrar** → **Criar conta**.
2. Cadastre-se com seu e-mail.
3. No Supabase, vá em **SQL Editor** e rode (trocando o e-mail):

```sql
update perfis set papel = 'moderador'
where id = (select id from auth.users where email = 'seu@email.com');
```

4. Saia e entre de novo. O seletor de status aparece no detalhe das ocorrências.

> **Dica para testar mais rápido:** em **Authentication → Providers → Email**,
> desligue **Confirm email**. Assim o cadastro já entra direto, sem confirmar
> e-mail.

### Passo 6 — (Opcional) Dados de demonstração

```powershell
cd C:\dsh\tcc\mapa-acessivel
$env:SUPABASE_URL="https://SEU-PROJETO.supabase.co"
$env:SUPABASE_SERVICE_ROLE="sua-chave-service-role"
node scripts/seed.mjs
```

> A chave `service_role` só é usada aqui, no seu computador. Nunca a coloque
> em `config.js` nem no GitHub.

### Passo 7 — Publicar na Vercel

1. Crie uma conta em <https://vercel.com> (pode entrar com GitHub).
2. Suba a pasta do projeto para um repositório no GitHub
   (ou use **Add New → Project → Upload** arrastando a pasta).
3. Na Vercel, clique em **Add New… → Project** e escolha o repositório.
4. Configurações:
   - **Framework Preset:** `Other`
   - **Build Command:** (deixe vazio)
   - **Output Directory:** (deixe vazio)
5. Clique em **Deploy**. Em menos de um minuto você recebe um endereço
   `https://seu-projeto.vercel.app`.

---

## 4. Roteiro de teste (para a seção Resultados do TCC)

Marque cada item depois de testar. Este roteiro é a base dos testes da Etapa 1(d).

| # | Teste | Como fazer | Resultado esperado |
|---|---|---|---|
| T01 | Abrir o sistema | Acessar `#/` | Tela de entrada com título e botão Entrar |
| T02 | Criar conta | Entrar → Criar conta | Usuário logado, nome no topo |
| T03 | Login/logout | Sair e entrar novamente | Sessão mantida enquanto logado |
| T04 | Cadastrar ocorrência | Reportar, preencher e enviar | Ocorrência criada como **Pendente** |
| T05 | Foto | Anexar imagem no cadastro | Imagem aparece no detalhe |
| T06 | Geolocalização | Clicar em "Usar minha localização" | Marcador no ponto e coordenadas na tela |
| T07 | Mapa e filtros | Marcar categoria e status | Só os pontos filtrados aparecem |
| T08 | Busca | Digitar parte do título | Lista e mapa filtram |
| T09 | Apoiar | Clicar em Apoiar duas vezes | Contador sobe e depois desce |
| T10 | Comentar | Escrever e enviar | Comentário aparece com nome e data |
| T11 | Moderar | Como moderador, mudar status | Selo muda e histórico registra |
| T12 | Rota | Marcar origem e destino | Traçado no mapa + barreiras listadas |
| T13 | Teclado | Navegar só com Tab e Enter | Tudo acessível, foco sempre visível |
| T14 | Leitor de tela | Usar NVDA no cadastro | Campos e mensagens são lidos |
| T15 | Celular | Abrir em 360 px de largura | Sem rolagem horizontal, menu recolhido |
| T16 | Contraste | Rodar axe DevTools | Nenhum erro crítico |
| T17 | Editar ocorrência própria | Abrir a ocorrência pendente → Editar → salvar | Alterações gravadas, inclusive troca de foto |
| T18 | Excluir ocorrência própria | Abrir a ocorrência → Excluir → confirmar | Some do mapa e da lista |
| T19 | Tema escuro | Ativar o botão ◐ e percorrer as telas | Nenhum texto ilegível |

---

## 5. Problemas comuns

| Sintoma | Causa provável | Solução |
|---|---|---|
| Tela "Sistema ainda não configurado" | `js/config.js` sem as chaves | Repita o Passo 3 |
| "Não foi possível abrir a tela" | `schema.sql` não rodou | Repita o Passo 2 |
| Mapa cinza | Sem internet ou CDN bloqueado | Verifique a conexão |
| Cadastro não entra | Confirmação de e-mail ligada | Confirme o e-mail ou desligue a opção |
| "Apenas moderadores podem alterar o status" | Usuário comum tentando moderar | Rode o `update` do Passo 5 |
| Foto não envia | Bucket `fotos` não criado | Rode o `schema.sql` novamente |
| Tela travada em "Carregando…" | Scripts bloqueados pelo navegador (Brave Shields, uBlock) ou pasta `vendor` não enviada | As bibliotecas são locais desde a versão atual. Recarregue com `Ctrl + F5`; se persistir, desligue o escudo para o site e confira se `vendor/` subiu junto |
| "Onde estou" mostra a cidade, não a rua | O sistema operacional não entregou a posição; o sistema usou a estimativa por IP | Ative Configurações › Privacidade e segurança › Localização (Windows) para precisão de rua |
| "Onde estou" não faz nada | Página aberta em `http://` de rede local ou `file://` | Abra em `https://` (Vercel) ou `localhost` |
| "Não foi possível abrir a tela" ao navegar rápido | Duas telas montando ao mesmo tempo | Corrigido na versão atual: recarregue com `Ctrl + F5` |
| Mapa escuro com texto apagado | Versão antiga do CSS em cache | Recarregue com `Ctrl + F5` |

---

## 6. Privacidade e serviços externos

O sistema pede a localização **somente** quando o usuário clica em "Onde estou" ou
"Usar minha localização". A posição não é gravada, apenas usada para centralizar o
mapa ou preencher o ponto da ocorrência.

Se o aparelho não informar a posição (comum no Windows com os serviços de
localização desligados), o botão "Onde estou" usa uma **estimativa por endereço IP**
em serviços públicos (ipinfo, freeipapi, ipwho.is e geojs, tentados em ordem), que
acerta a cidade e não a rua. O resultado fica em cache por 30 minutos no navegador.
Para desativar essa estimativa — por exemplo, se a orientação pedir para não
consultar terceiros — basta colocar `LOCALIZACAO_POR_IP: false` em `js/config.js`.

---

## 7. Acessibilidade implementada (WCAG 2.1 AA)

- Atalho "Pular para o conteúdo" e marcos (`header`, `nav`, `main`, `footer`).
- Foco sempre visível (`:focus-visible` com contraste alto).
- Todos os campos com `label` associado; erros anunciados com `role="alert"`.
- Mensagens flutuantes em região `aria-live="polite"`.
- Ícones decorativos com `aria-hidden="true"`; imagens com texto alternativo descritivo.
- Contraste mínimo de 4,5:1 no texto e 3:1 nos componentes.
- Controle de tamanho de fonte (A+/A−) e tema escuro.
- Lista de ocorrências como alternativa textual ao mapa.
- Respeito a `prefers-reduced-motion`.
