# Finance

![CI](https://github.com/kaue-souza7/finance-project/actions/workflows/ci.yml/badge.svg)

Sistema web **mobile-first (PWA)** para planejamento financeiro mensal. O Finance
reúne orçamento, contas a pagar, gastos por categoria e investimentos em uma
visão simples — feita para consultar e agir rápido pelo celular.

<p align="center">
  <img src="docs/screenshots/dashboard-light.png" alt="Dashboard do Finance com resumo do mês, contas a pagar e gastos por categoria" width="100%" />
</p>

## Sobre o projeto

Planejar o mês não deveria exigir uma planilha. O Finance parte de uma ideia
simples: definir quanto você pode gastar, lançar as despesas e acompanhar o
quanto ainda resta — em uma visão clara e direta.

O dashboard mostra o resumo do mês, o teto diário e as próximas contas. A partir
dele, você navega para planejamentos, transações, categorias e relatórios. O
sistema também cobre investimentos, metas, lazer, listas de compras e
organizações compartilhadas, sempre com foco em uso no celular.

A interface usa uma camada funcional com efeito *Liquid Glass* (barra superior e
controles), superfícies de conteúdo opacas e temas claro e escuro.

## Funcionalidades

### Planejamento e gastos

- **Dashboard mensal** — orçamento disponível, teto diário, contas em aberto e
  top categorias.
- **Planejamentos** — receita prevista, teto de despesas e investimento planejado
  por mês; cópia do mês anterior.
- **Transações** — cadastro, edição, filtros, ordenação e marcação de contas como
  pagas.
- **Gastos por categoria** — visão mensal ou anual, com gráfico de distribuição e
  evolução mês a mês.
- **Investimentos** — acompanhamento do total investido e da evolução mensal.

### Módulos extras

- **Simulador de metas** — juros compostos, acúmulo de patrimônio e renda passiva.
- **Viagens & Lazer** — eventos, participantes, despesas e cálculo de custos de
  deslocamento.
- **Chat** — conversas privadas com convites entre usuários.
- **Checklist de mercado** — listas de compras com itens, compartilhamento e
  convites.
- **Organização adicional** — estrutura compartilhada para receitas e despesas
  extras.

### Conta e plataforma

- **Autenticação** com JWT, refresh tokens, recuperação de senha e WebAuthn
  (passkeys).
- **PWA instalável**, com suporte a atualização e tema claro/escuro.
- **Mobile-first**: alvos de toque de 44 px, foco visível e respeito a
  `prefers-reduced-motion` e `prefers-reduced-transparency`.

## Capturas de tela

| Tema escuro | Gastos por categoria (mobile) |
| --- | --- |
| <img src="docs/screenshots/dashboard-dark.png" alt="Dashboard no tema escuro" width="100%" /> | <img src="docs/screenshots/gastos-por-categoria-light.png" alt="Tela de gastos por categoria no celular" width="260" /> |

## Stack

### Backend

- **FastAPI** — API REST
- **PostgreSQL** — banco de dados relacional
- **SQLAlchemy 2.0** — ORM
- **Alembic** — migrações
- **JWT + refresh tokens** — autenticação
- **SlowAPI** — rate limiting

### Frontend

- **React 18** — UI
- **Vite** — bundler
- **TypeScript** — tipagem
- **TailwindCSS** — estilos utilitários
- **React Router** — navegação
- **Recharts** — gráficos
- **Vitest + Testing Library** — testes

## Estrutura

```
.
├── backend/              # API FastAPI
│   ├── app/              # código da aplicação
│   ├── alembic/          # migrações
│   ├── scripts/          # utilitários locais
│   └── requirements.txt
├── frontend/             # SPA React
│   └── src/
├── docs/screenshots/     # imagens usadas na documentação
├── .github/workflows/    # CI
└── SECURITY.md           # política de segurança
```

## Como rodar

Requisitos: Python 3.12+, Node 22+ e PostgreSQL 16+.

### Banco de dados

Se preferir subir o PostgreSQL com Docker:

```bash
docker run -d --name finance-db \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=finance_db \
  -p 5432:5432 \
  postgres:16-alpine
```

### Backend

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env
# edite .env com DATABASE_URL, SECRET_KEY e demais credenciais
alembic upgrade head
uvicorn app.main:app --reload
```

A API fica em `http://localhost:8000` e o Swagger em
[`/docs`](http://localhost:8000/docs).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

O frontend fica em `http://localhost:5173` e faz proxy de `/api` para a API local.

## Testes e qualidade

```bash
# backend
cd backend
ruff check app tests
pytest -q

# frontend
cd frontend
npm run lint
npm run typecheck
npm run test:run
npm run build
```

O CI executa esses comandos em push e pull request.

## Deploy

O deploy no Render está documentado em [DEPLOY.md](DEPLOY.md), incluindo
migrations, health check, pre-deploy e variáveis de ambiente.

## Documentação

- [ARCHITECTURE.md](ARCHITECTURE.md) — decisões de arquitetura e fluxo de dados
- [DEPLOY.md](DEPLOY.md) — deploy e operação
- [SECURITY.md](SECURITY.md) — política de segurança e resposta a incidentes

## Segurança

Nunca commite credenciais reais. Leia [SECURITY.md](SECURITY.md) antes de alterar
configurações de autenticação ou lidar com um vazamento.

## Licença

MIT
