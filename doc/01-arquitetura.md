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
- Interface de voz com gravação, visualização de chat e playback
- Configurações de API via modal
- Comunicação SSE para respostas em streaming

### 2. Voice Sidecar Python (Porta 8000)
Serviço FastAPI independente que orquestra o processamento de áudio:
- **STT** — Speech-to-text com Whisper Tiny
- **TTS** — Text-to-speech com Piper PT-BR

### 3. LLM Externo
- OpenAI-compatible API (LM Studio, OpenAI, etc.)
- Configurável via UI ou cookies
- Recebe texto transcrito e retorna respostas em streaming

## Fluxo de Comunicação

```
Navegador                   Next.js                 Sidecar                LLM
   │                          │                       │                     │
   ├─Mic Stream────────────▶│                       │                     │
   │                          ├─POST /stt──────────▶│                     │
   │                          │◀─{text}─────────────┤                     │
   │                          ├─POST chat/completions ─────────────────▶│
   │                          │◀─SSE stream─────────┤                     │
   │                          ├─POST /tts──────────▶│                     │
   │                          │◀─audio/wav──────────┤                     │
   │◀─NDJSON stream──────────┤                       │                     │
   │  {text, audio}           │                       │                     │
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

## Variáveis e Endpoints Chave

- **NEXT_PUBLIC_SIDECAR_URL** → `http://localhost:8000` (ou default no código)
- **LLM_API_URL** → `http://localhost:1234/v1/chat/completions` (LM Studio default)
- **API_KEY** → Chave de autenticação para o LLM

## Estrutura do Projeto

```
├── src/                    # Frontend Next.js
│   ├── app/
│   │   ├── layout.tsx      # Layout root com SettingsProvider
│   │   ├── page.tsx        # Home page (VoiceInterface)
│   │   └── api/chat/route.ts  # Orquestrador API
│   ├── components/
│   │   ├── voice-interface.tsx   # Componente principal de voz
│   │   ├── settings-modal.tsx    # Modal de configurações
│   │   └── ui/                 # Shadcn/UI components
│   ├── hooks/
│   │   ├── use-speech.ts       # Hook core para gravação e streaming
│   │   ├── use-settings.tsx    # Contexto global de configurações
│   │   └── use-mobile.tsx      # Detecção mobile
│   └── lib/                # Utils (cn, etc.)
├── sidecar/                # Python Voice Service
│   ├── main.py             # FastAPI endpoints (/stt, /tts)
│   ├── stt.py              # Whisper STT engine
│   ├── tts.py              # Piper TTS engine
│   └── requirements.txt    # Dependências
├── doc/                    # Documentação (este diretório)
└── openspec/               # Especificações do projeto
```

## Requisitos de Sistema

- **Node.js 18+** para o frontend
- **Python 3.9+** para o sidecar
- **GPU com CUDA 12.x** recomendado (fallback automático para CPU)
- **Microfone** acessível via `navigator.mediaDevices.getUserMedia`