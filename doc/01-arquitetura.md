# Arquitetura do Projeto — Voice AI Assistant

## Visão Geral

O projeto é um assistente de voz conversacional construído com Next.js no frontend e um serviço Python sidecar para processamento de áudio. O sistema permite que usuários falem com a IA, ouçam respostas em português (Brasil) e mantenham conversas fluidas via microfone.

```
┌──────────────────────┐         ┌─────────────────────────┐
│   Frontend (Next.js) │  HTTP   │   Voice Sidecar (Python) │
│   Port: 3000         │◄───────►│   Port: 8000           │
│   React + TypeScript │         │   FastAPI              │
└──────────────────────┘         └─────────────────────────┘
        ▲                                    ▲
        │                                    │
        ▼                                    ▼
    /api/chat                   ┌──────────────────┐  ┌────────────────┐
    (orquestrator)             │   STT Engine     │  │   TTS Engine   │
                               │   Whisper Tiny   │  │   Piper PT-BR  │
        ▲                        └──────────────────┘  └────────────────┘
        │
        ▼
   OpenAI API / LM Studio (3rd party)
```

## Componentes Principais

### 1. Frontend Next.js (Porta 3000)
- Interface React com TypeScript
- Interface de voz com gravação, visualização de chat, tool call rows e playback
- Configurações de API + ferramentas + MCP via modal com abas
- Histórico de conversa persistido em localStorage
- Comunicação NDJSON (eventos tipados) para respostas em streaming

### 2. Voice Sidecar Python (Porta 8000)
Serviço FastAPI independente que orquestra o processamento de áudio:
- **STT** — Speech-to-text com Whisper Tiny
- **TTS** — Text-to-speech com Piper PT-BR

### 3. LLM Externo
- OpenAI-compatible API (LM Studio, OpenAI, etc.)
- Configurável via UI ou cookies
- Recebe texto + histórico + schemas de ferramentas e retorna respostas em streaming
- Suporta function calling (tool_calls) para loop agentico multi-iteração

### 4. Ferramentas (Tools)
- Built-ins: `time_date`, `calculator` (mathjs), `web_search` (DuckDuckGo)
- MCP: ferramentas carregadas dinamicamente de servidores MCP externos (stdio / SSE / Streamable HTTP)

## Fluxo de Comunicação

```
Navegador                   Next.js                 Sidecar                LLM
   │                          │                       │                     │
   ├─Mic Stream──────────────▶│                       │                     │
   │                          ├─POST /stt────────────▶│                     │
   │                          │◀─{text}───────────────┤                     │
   │                          ├─POST chat/completions (+ tools + history) ─▶│
   │                          │◀─SSE stream (delta.content / delta.tool_calls)
   │                          │  [tool_calls iteration]                     │
   │                          ├─executa ferramentas locais / MCP            │
   │                          ├─POST chat/completions (+ tool results) ─────▶│
   │                          │◀─SSE stream (delta.content "stop")          │
   │                          ├─POST /tts────────────▶│  (chunk a chunk)    │
   │                          │◀─audio/wav────────────┤                     │
   │◀─NDJSON stream───────────┤                       │                     │
   │  {type:"tool_call"...}   │                       │                     │
   │  {type:"tool_result"...} │                       │                     │
   │  {type:"text", audio}    │                       │                     │
   │  {type:"final"}          │                       │                     │
```

## Tecnologias Principais

| Categoria | Tecnologia |
|-----------|-----------|
| Framework | Next.js 15.5 App Router |
| UI Components | Shadcn/UI (Radix UI + Tailwind) |
| Styling | Tailwind CSS com tokens customizados |
| STT Engine | faster-whisper (tiny model, CUDA/cuDNN) |
| TTS Engine | piper-tts (pt_BR-faber-medium.onnx) |
| Backend API | FastAPI + uvicorn |
| Ferramentas built-in | mathjs (calculadora), duck-duck-scrape (busca) |
| Ferramentas MCP | @modelcontextprotocol/sdk (SSE, Streamable HTTP, stdio) |

## Variáveis e Endpoints Chave

- **SIDECAR_URL** → `http://localhost:8000` (default no código)
- **OPENAI_API_URL** → `https://api.openai.com/v1/chat/completions` (ou LM Studio)
- **OPENAI_API_KEY** → Chave de autenticação para o LLM
- **LLM_MODEL** → Modelo a usar (default: `gpt-3.5-turbo`)

## Estrutura do Projeto

```
├── src/                    # Frontend Next.js
│   ├── app/
│   │   ├── layout.tsx              # Layout root com SettingsProvider
│   │   ├── page.tsx                # Home page (VoiceInterface)
│   │   └── api/
│   │       ├── chat/
│   │       │   ├── route.ts        # Orquestrador slim (POST /api/chat)
│   │       │   ├── config.ts       # resolveConfig() — cookies + env
│   │       │   ├── sidecar.ts      # transcribeAudio(), synthesizeText()
│   │       │   ├── pipeline.ts     # runAgenticPipeline() — loop agentico
│   │       │   └── tools/
│   │       │       ├── index.ts        # buildToolRegistry(), executeTool()
│   │       │       ├── time-date.ts    # Ferramenta time_date
│   │       │       ├── calculator.ts   # Ferramenta calculator (mathjs)
│   │       │       ├── web-search.ts   # Ferramenta web_search
│   │       │       └── mcp-manager.ts  # Conexão e execução MCP
│   │       └── mcp/
│   │           └── probe/route.ts  # POST /api/mcp/probe
│   ├── components/
│   │   ├── voice-interface.tsx     # Componente principal de voz
│   │   ├── settings-modal.tsx      # Modal de configurações (4 abas)
│   │   ├── tool-call-row.tsx       # Row colapsável para tool calls
│   │   └── ui/                     # Shadcn/UI components
│   ├── hooks/
│   │   ├── use-speech.ts           # Hook core: gravação, streaming, histórico
│   │   ├── use-settings.tsx        # Contexto global de configurações + MCP
│   │   └── use-mobile.tsx          # Detecção mobile
│   └── lib/
│       ├── utils.ts                # cn(), nanoid()
│       └── message-types.ts        # Message, StreamEvent, MCPServerConfig
├── sidecar/                # Python Voice Service
│   ├── main.py             # FastAPI endpoints (/stt, /tts)
│   ├── stt.py              # Whisper STT engine
│   ├── tts.py              # Piper TTS engine
│   └── requirements.txt    # Dependências
├── doc/                    # Documentação (este diretório)
└── openspec/               # Especificações e mudanças do projeto
    ├── config.yaml
    ├── specs/              # Specs de capacidades (por feature)
    └── changes/            # Mudanças propostas e arquivadas
```

## Requisitos de Sistema

- **Node.js 18+** para o frontend
- **Python 3.9+** para o sidecar
- **GPU com CUDA 12.x** recomendado (fallback automático para CPU)
- **Microfone** acessível via `navigator.mediaDevices.getUserMedia`