# Sistema de Controle de EPI - Swissport CGH

Aplicação web responsiva para controle de estoque e entrega de EPIs, com login, perfis de acesso, estoque separado por local e alerta de perda antes da vida útil prevista.

## O que esta versão faz

- Login com e-mail e senha via Supabase Auth.
- Primeiro usuário cadastrado vira Administrador automaticamente.
- Usuários seguintes entram como Entregador inativo e precisam ser liberados pelo Administrador.
- Perfis:
  - Administrador: cadastros, estoque, transferências, usuários, alertas e dashboard.
  - Entregador: registrar entrega, consultar colaborador e ver estoque do Almoxarifado.
- Cadastro de colaboradores.
- Cadastro fixo de EPIs/CAs.
- Controle de estoque da Sala 306.
- Controle de estoque do Almoxarifado/Sala de EPI.
- Entrada de fornecedor na Sala 306.
- Transferência em lote da Sala 306 para o Almoxarifado.
- Entrega de EPI para colaborador com baixa automática do Almoxarifado.
- Histórico recente por colaborador.
- Vida útil prevista por EPI/CA.
- Alerta quando o colaborador retira novo EPI antes do prazo e o motivo contém “perda”.
- Geração de PNG do alerta para envio à gerência.
- Layout responsivo para celular.

## Estrutura do projeto

```txt
controle-epi-swissport/
├─ src/
│  ├─ App.jsx
│  ├─ main.jsx
│  ├─ styles.css
│  ├─ lib/
│  │  ├─ supabase.js
│  │  └─ png.js
│  ├─ components/
│  │  ├─ Layout.jsx
│  │  └─ Loading.jsx
│  └─ pages/
│     ├─ Login.jsx
│     ├─ Dashboard.jsx
│     ├─ Entrega.jsx
│     ├─ Estoque.jsx
│     ├─ Cadastros.jsx
│     ├─ Usuarios.jsx
│     └─ Alertas.jsx
├─ supabase/
│  └─ schema.sql
├─ .env.example
├─ netlify.toml
├─ package.json
└─ README.md
```

## Como colocar no ar

### 1. Criar projeto no Supabase

1. Acesse o Supabase.
2. Crie um novo projeto.
3. Abra **SQL Editor**.
4. Copie todo o conteúdo de `supabase/schema.sql`.
5. Cole no SQL Editor e execute.

### 2. Pegar as chaves do Supabase

No Supabase, vá em:

**Project Settings > API**

Copie:

- Project URL
- anon public key

### 3. Configurar variáveis no Netlify

No Netlify, crie um novo site a partir deste projeto.

Adicione as variáveis de ambiente:

```txt
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=SUA_CHAVE_ANON_PUBLIC
```

### 4. Build no Netlify

Configuração já está no `netlify.toml`:

```txt
Build command: npm run build
Publish directory: dist
```

### 5. Primeiro acesso

1. Acesse o link do site publicado.
2. Clique em **Criar primeiro acesso / solicitar acesso**.
3. Cadastre seu e-mail e senha.
4. O primeiro usuário criado vira Administrador automaticamente.
5. Depois disso, outros usuários que criarem acesso ficarão inativos até liberação em **Usuários**.

## Como usar

### Cadastro inicial

Como Administrador:

1. Acesse **Cadastros > EPIs / CAs**.
2. Cadastre os EPIs, CAs, tamanhos e vida útil prevista.
3. Acesse **Cadastros > Colaboradores**.
4. Cadastre matrícula, nome, função, área e turno.

### Entrada de fornecedor

1. Vá em **Estoque**.
2. Use **Entrada fornecedor**.
3. Selecione o EPI.
4. Informe a quantidade recebida.
5. O saldo entra na **Sala 306**.

### Transferência para Almoxarifado

1. Vá em **Estoque**.
2. Use **Transferência para Almox.**.
3. Selecione EPI e quantidade.
4. O sistema baixa da **Sala 306** e aumenta no **Almoxarifado**.

### Entrega de EPI

1. Vá em **Entregar EPI**.
2. Pesquise o colaborador por matrícula ou nome.
3. Selecione o EPI.
4. Informe quantidade e motivo.
5. Confirme a entrega.
6. O sistema baixa automaticamente do **Almoxarifado**.

### Alerta por perda antes do prazo

O alerta será gerado quando:

- o colaborador já retirou o mesmo EPI anteriormente;
- a nova retirada ocorre antes da vida útil prevista;
- o motivo informado contém a palavra “perda”.

Exemplo:

- Luva com vida útil de 7 dias.
- Colaborador retirou em 01/06.
- Retirou novamente em 04/06.
- Motivo: perda.
- O sistema gera alerta e permite baixar um PNG.

## Observações importantes

- Esta é uma versão inicial/MVP.
- O sistema usa Supabase como banco e autenticação.
- Não coloque a chave `service_role` no front-end. Use somente a chave `anon public`.
- Para uso real com dados de colaboradores, valide internamente as regras de LGPD e armazenamento externo.
- Faça backup periódico das tabelas do Supabase.

## Próximas melhorias possíveis

- Importação em massa de colaboradores via CSV.
- Relatório mensal em PDF.
- Ficha de entrega individual por colaborador.
- Assinatura na tela do celular.
- Dashboard com gráficos.
- Registro de foto/comprovante.
- Busca avançada por área, função, turno e período.
