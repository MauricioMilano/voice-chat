# Frontend Next.js — Documentação Completa

## Visão Geral

O frontend é uma aplicação Next.js 15.5 com App Router, React 19 e TypeScript. A interface permite gravação de áudio do microfone, visualização de conversas e playback de respostas sintetizadas pela IA.

## Configuração do Projeto (`package.json`)

```json
{
  "name": "next-template",
  "version": "0.1.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start"
  }
}
```

## Dependências Principais

### Core
- **next** — Framework Next.js (versão 15.5.18)
- **react** + **react-dom** — React 19.2 com hooks modernos
- **typescript** — Tipagem forte para todo o código

### UI
- **@radix-ui/react-* (vários)** — Primitivos acessíveis para diálogos, botões, selects, etc.
- **tailwindcss-animate** — Animações com Tailwind CSS
- **class-variance-authority** + **clsx** + **tailwind-merge** — Gestão de classes condicionais

### Ícones e Utilitários
- **lucide-react** — Biblioteca de ícones SVG
- **date-fns** — Manipulação de datas
- **sonner** — Notificações toast

### Ferramentas e MCP
- **mathjs** — Avaliação segura de expressões matemáticas (sem `eval`)
- **duck-duck-scrape** — Web search via DuckDuckGo
- **@modelcontextprotocol/sdk** — Suporte a MCP (SSE, Streamable HTTP, stdio)

### Formulários
- **react-hook-form** + **@hookform/resolvers** — Gestão de formulários com validação
- **zod** — Esquema de validação

## Estrutura do Projeto

```
src/
├── app/                    # Rotas e páginas Next.js (App Router)
│   ├── layout.tsx          # Layout root da aplicação
│   ├── page.tsx            # Página inicial (página padrão)
│   └── api/
│       ├── chat/
│       │   ├── route.ts        # Orquestrador slim (POST /api/chat)
│       │   ├── config.ts       # resolveConfig() — lê cookies e env
│       │   ├── sidecar.ts      # transcribeAudio(), synthesizeText()
│       │   ├── pipeline.ts     # runAgenticPipeline() — loop agentico NDJSON
│       │   └── tools/          # Registro de ferramentas (built-in + MCP)
│       └── mcp/
│           └── probe/route.ts  # POST /api/mcp/probe — testa servidores MCP
├── components/             # Componentes React
│   ├── voice-interface.tsx # Interface principal de voz
│   ├── settings-modal.tsx  # Modal de configurações (4 abas)
│   ├── tool-call-row.tsx   # Row colapsável para tool calls
│   └── ui/                 # Componentes UI reutilizáveis (Shadcn/UI)
├── hooks/                  # Hooks customizados
│   ├── use-speech.ts       # Hook principal: gravação, histórico, streaming
│   ├── use-settings.tsx    # Contexto de configurações + MCP servers
│   └── use-mobile.tsx      # Detecção de dispositivo móvel
└── lib/                    # Utilitários compartilhados
    ├── utils.ts            # cn(), nanoid()
    └── message-types.ts    # Message, StreamEvent, MCPServerConfig
```

## Arquivos Principais

### `src/app/layout.tsx` — Layout Root
Define a estrutura HTML base, fontes e provedores globais:
- **Fontes**: Geist Sans + Geist Mono (via Google Fonts com CSS variables)
- **SettingsProvider**: Envolve toda a aplicação para expor configurações via context API
- **Toaster**: Exibição de notificações Sonner no topo da tela

### `src/app/page.tsx` — Página Inicial
Página simples que centraliza o `VoiceInterface`:
```tsx
<div className="flex flex-col items-center justify-center min-h-screen p-8 bg-canvas">
  <main className="w-full max-w-2xl">
    <VoiceInterface />
  </main>
</div>
```

### `src/app/globals.css` — Estilos Globais
Define as diretrizes base do Tailwind e variáveis CSS:
- Classes para containers de scroll-area
- Variáveis para cores customizadas (canvas, ink, surface, primary, etc.)
- Media queries para dark mode

## Scripts Disponíveis

| Comando | Descrição |
|---------|-----------|
| `pnpm dev` | Inicia servidor de desenvolvimento em http://localhost:3000 |
| `pnpm build` | Gera build de produção estática |
| `pnpm start` | Executa o servidor de produção |

## Padrões Utilizados

- **App Router**: Todas as rotas usam a estrutura de arquivos do Next.js App Router (`src/app/`)
- **Componentes Client-Side**: Uso de `"use client"` em componentes que necessitam hooks e estado local
- **Server Components por padrão**: Componentes sem `"use client"` são renderizados no servidor (RSC)

## Configuração TypeScript (`tsconfig.json`)
Configurações baseadas no Next.js 15:
- Path aliases configurados (ex.: `@/` mapeia para `src/`)
- Strict mode habilitado
- Resoluções de tipos para React, Node e DOM