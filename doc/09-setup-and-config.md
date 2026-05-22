# Configuração e Setup — Guia Inicial

## Visão Geral

O projeto requer configuração em três camadas: o ambiente Python (sidecar), o Next.js frontend, e a comunicação entre ambos via HTTP.

---

## 1. Frontend — Configuração do Next.js

### Dependências (`package.json`)

| Categoria | Pacotes |
|-----------|---------|
| **Core** | `next@^15.5`, `react@^19.2`, `typescript` |
| **UI** | Shadcn/UI, tailwindcss-animate, class-variance-authority |
| **Forms** | react-hook-form + zod |
| **Icons** | lucide-react |
| **Utilitários** | date-fns, sonner (toasts), cmdk |

### Scripts Disponíveis

```bash
pnpm dev        # Inicia servidor de desenvolvimento (port 3000)
pnpm build      # Gera build de produção estática
pnpm start      # Executa o servidor de produção
pnpm lint       # Executa linter do Next.js
```

### Configuração TypeScript (`tsconfig.json`)

Configurações baseadas no Next.js 15:
- Path aliases configurados (ex.: `@/` mapeia para `src/`)
- Strict mode habilitado
- Resoluções de tipos para React, Node e DOM

---

## 2. Python Sidecar — FastAPI + Whisper + Piper

### Instalação do Ambiente Virtual

```bash
cd sidecar
python -m venv venv
source venv/bin/activate    # Linux/Mac
# ou: venv\Scripts\activate  # Windows (PowerShell)
pip install -r requirements.txt
```

### Dependências (`requirements.txt`)

| Pacote | Função | Versão |
|--------|--------|--------|
| **fastapi** | Framework web Python | Último |
| **uvicorn** | ASGI server para FastAPI | Último |
| **faster-whisper** | Engine STT baseada em Whisper | Última |
| **piper-tts** | Motor de TTS Piper (PT-BR) | Última |
| **python-multipart** | Parsing de multipart/form-data | Última |
| **numpy** | Computação numérica | Última |
| **nvidia-cublas-cu12** | CUDA cuBLAS para GPU NVIDIA | 12.x |
| **nvidia-cudnn-cu12** | CUDA cuDNN para otimizações de rede neural | 8.x+ |

### Inicialização e Execução

O sidecar é iniciado diretamente via:

```bash
cd sidecar
python main.py
# ou, equivalente:
uvicorn main:app --host 0.0.0.0 --port 8000
```

No `main.py`, a inicialização ocorre globalmente:

```python
from stt import Transcriber
from tts import Synthesizer

app = FastAPI()

stt_engine = Transcriber()       # Whisper modelo tiny, device=auto (CUDA se disponível)
tts_engine = Synthesizer()        # Piper PT-BR
```

O `Transcriber` é inicializado automaticamente no startup do servidor — se CUDA falhar, faz fallback para CPU. O `Synthesizer` carrega o modelo PT-BR na memória.

---

## 3. Integração Frontend ↔ Sidecar

No `src/app/api/chat/route.ts`, as chamadas ao sidecar são feitas via:

- **STT:** `fetch('http://localhost:8000/stt', { method: 'POST', body: formData })`
- **TTS:** `fetch('http://localhost:8000/tts', { method: 'POST' ... })`

A URL do sidecar é configurável via variável de ambiente ou hardcoded no código.

---

## 4. Configuração do LLM Externo

### Variáveis (via Cookies ou Env)

| Cookie / Env | Default | Uso |
|-------------|---------|-----|
| `api_url` (`OPENAI_API_URL`) | `https://api.openai.com/v1/chat/completions` | URL base do LLM |
| `api_key` (`OPENAI_API_KEY`) | *obrigatório* | Chave de autenticação do LLM |
| `api_model` (`LLM_MODEL`) | `gpt-3.5-turbo` | Modelo a usar |

A URL base é completada automaticamente com `/chat/completions`.

---

## 5. Fluxo de Inicialização Completo

1. **Frontend** — `pnpm dev`
2. **Sidecar Python** — `python sidecar/main.py` (porta 8000)
3. **LLM Externo** — `lm_studio`, `ollama`, etc. na porta do serviço escolhido

### Configuração Padrão LM Studio

| Setting | Valor |
|---------|-------|
| `apiUrl` | `"http://localhost:1234/v1"` |
| `apiKey` | `"lm-studio"` |
| `model` | Primeiro disponível no servidor |
| `reviewSTT` | `false` (modo direto) |
| `showChatHistory` | `true` (histórico completo) |

---

## 6. Observações Importantes

### Microfone Requerido
O sistema usa `navigator.mediaDevices.getUserMedia({ audio: true })`. O navegador pode pedir permissão ao microfone — o usuário deve autorizar.

### Porta do Sidecar
A configuração padrão é **porta 8000** (hardcoded em `main.py`). Se usar um serviço local, não há necessidade de expor ao público via internet.

### CUDA vs CPU para STT
- **Com GPU**: `device='cuda'`, `compute_type='float16'` → mais rápido e preciso
- **Sem GPU**: fallback automático para `device='cpu'`, `compute_type='int8'` (quantizado)

### Modelos LLM Disponíveis
O sistema não é limitado a OpenAI — qualquer API compatível com o endpoint `/models` funciona. Ex.: LM Studio, Ollama, Anthropic Claude, etc.

### Persistência de Configurações
Configurações salvas em **dois lugares**: `localStorage` (cliente) + cookies (server-side). Isso garante que o servidor pode ler configurações sem precisar re-renderizar a tela toda ao recarregar.

---

## 7. Fluxo de Inicialização do Sistema

```
[Startup]
   │
   ├─ Frontend: Next.js dev server (port 3000)
   │     └─ Carrega hooks, components, hooks contextos
   │
   ├─ Sidecar Python: FastAPI + Whisper Tiny + Piper PT-BR
   │     └─ Inicializa em CPU/GPU via fallback automático
   │
   └─ LLM Externo: OpenAI/LM Studio/Ollama (qualquer compatível)
         └─ Carrega modelo selecionado na interface

[Pronto]
├─ Frontend carrega todos os hooks e provedores
├─ Sidecar está a escutar em :8000 (/stt, /tts)
└─ LLM externo responde via API REST
```

---

## 8. Estrutura de Arquivos do Projeto

```
jade-octopus-hum/           # Projeto principal (Next.js + Voice AI)
├── src/                    # Frontend Next.js
│   ├── app/                # Rotas e páginas Next.js (App Router)
│   │   ├── layout.tsx      # Layout root da aplicação
│   │   ├── page.tsx        # Home page (VoiceInterface)
│   │   └── api/chat/route.ts  # Orquestrador API
│   ├── components/         # Componentes React
│   │   ├── voice-interface.tsx    # Componente principal de voz
│   │   ├── settings-modal.tsx     # Modal de configurações
│   │   └── ui/                # Shadcn/UI components
│   ├── hooks/              # Hooks customizados
│   │   ├── use-speech.ts      # Hook principal: gravação, transcrição e streaming
│   │   ├── use-settings.tsx   # Contexto global de configurações
│   │   └── use-mobile.tsx     # Detecção de dispositivo móvel
│   └── lib/                # Utilitários (ex.: cn)
├── sidecar/                # Python Voice Service
│   ├── main.py             # FastAPI endpoints (/stt, /tts)
│   ├── stt.py              # Whisper STT engine
│   ├── tts.py              # Piper TTS engine
│   └── requirements.txt    # Dependências
├── doc/                    # Documentação (este diretório)
└── openspec/               # Especificações do projeto