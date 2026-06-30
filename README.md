# BeachFlag

Aplicação web portuguesa para reportar, validar e apresentar a bandeira atual
das praias. A plataforma é colaborativa e não substitui a sinalização oficial,
nadadores-salvadores, autoridades locais ou instruções de segurança no local.

## Stack

- Next.js com App Router
- TypeScript
- Tailwind CSS
- PostgreSQL
- Prisma
- pnpm
- Vitest

## Requisitos

- Node.js
- pnpm
- PostgreSQL local ou remoto

## Instalar dependências

```bash
pnpm install
```

## Configurar ambiente

Cria um ficheiro `.env` a partir do exemplo:

```bash
cp .env.example .env
```

Atualiza `DATABASE_URL` com a ligação PostgreSQL pretendida.

Exemplo de desenvolvimento:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/beachflag?schema=public"
```

## Prisma

Gerar o Prisma Client:

```bash
pnpm prisma:generate
```

Correr migrations em desenvolvimento:

```bash
pnpm prisma:migrate
```

Correr seed com praias portuguesas de exemplo:

```bash
pnpm prisma:seed
```

O seed cria:

- Carcavelos
- Costa da Caparica
- Guincho
- Nazaré
- Matosinhos

## Desenvolvimento

Arrancar a aplicação:

```bash
pnpm dev
```

A app fica disponível em `http://localhost:3000`.

## Verificações

Typecheck:

```bash
pnpm typecheck
```

Lint:

```bash
pnpm lint
```

Testes:

```bash
pnpm test
```

Build:

```bash
pnpm build
```

## Estado atual

Esta fase contém apenas o bootstrap técnico:

- página inicial simples em português de Portugal;
- configuração base de Next.js, TypeScript, Tailwind CSS, ESLint e Vitest;
- configuração inicial de Prisma para PostgreSQL;
- modelos iniciais para praias, reports, fontes, estado de bandeira, câmaras,
  observações ML, overrides administrativos e eventos de moderação;
- seed inicial com praias portuguesas.

Ainda não inclui motor de scoring completo, autenticação real, UI completa de
praias, painel admin completo, ML real ou processamento real de beach cams.
