# Voice Sidecar — Service Python (FastAPI)

## Visão Geral

O Voice Sidecar é um serviço FastAPI independente em Python que orquestra o processamento de áudio. Ele é executado na porta 8000 e fornece dois endpoints principais para STT (Speech-to-Text) e TTS (Text-to-Speech).

## Instalação do Ambiente Virtual

```bash
cd sidecar
python -m venv venv
source venv/bin/activate  # Linux/Mac
# ou: venv\Scripts\activate  # Windows
pip install -r requirements.txt
```

## Dependências (`requirements.txt`)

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

## Estrutura do Sidecar

```
sidecar/
├── main.py                    # FastAPI app e endpoints /stt, /tts
├── stt.py                     # Transcriber — classe STT com Whisper
├── tts.py                     # Synthesizer — classe TTS com Piper
├── pt_BR-faber-medium.onnx    # Modelo de voz PT-BR (~160MB)
├── pt_BR-faber-medium.onnx.json  # Configuração do modelo Piper
└── requirements.txt           # Dependências Python
```

## Inicialização e Execução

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

## Endpoints da API

### `POST /stt` (Speech-to-Text)

**Requisição:**
```python
# multipart/form-data
audio: UploadFile (arquivo de áudio, ex: audio.webm)
```

**Resposta:**
```json
{
  "text": "texto transcrito"
}
// ou vazio se não detectar fala:
{ "text": "" }
```

**Exemplo com cURL:**
```bash
curl -X POST http://localhost:8000/stt \
  -F "audio=@recording.webm"
```

### `POST /tts` (Text-to-Speech)

**Requisição:**
```json
{
  "text": "Texto a ser sintetizado em português."
}
```

**Resposta:** Stream de áudio WAV (`audio/wav`)

**Exemplo com cURL:**
```bash
curl -X POST http://localhost:8000/tts \
  -H "Content-Type: application/json" \
  -d '{"text": "Olá, como posso ajudar?"}' \
  --output response.wav
```

## Integração com o Frontend

As chamadas ao sidecar são encapsuladas em `src/app/api/chat/sidecar.ts`:

```typescript
// STT: Blob de áudio → texto transcrito
transcribeAudio(audioBlob: Blob, sidecarUrl: string): Promise<string>

// TTS: texto → base64 WAV
synthesizeText(text: string, sidecarUrl: string): Promise<string>
```

`transcribeAudio` é chamado em `route.ts` ao receber áudio multipart. `synthesizeText` é chamado em `pipeline.ts` dentro do loop agentico para cada chunk de texto.

A URL do sidecar é resolvida em `config.ts` a partir da variável de ambiente `SIDECAR_URL` (default: `http://localhost:8000`).

## Fallback GPU → CPU no STT

No `stt.py`, o `Transcriber.__init__()` tenta inicializar com CUDA primeiro. Se falhar, automaticamente:
1. Muda para `device='cpu'` e `compute_type='int8'`
2. Re-inicializa o modelo Whisper em CPU
3. Em tempo de execução, se a transcrição falhar no GPU, faz fallback automático

## Observações Importantes

- **Modelo Piper PT-BR**: O arquivo `pt_BR-faber-medium.onnx` (~160MB) deve estar presente na pasta do sidecar para o TTS funcionar
- **CUDA requerido**: Para desempenho ideal, é necessário CUDA 12.x com cuBLAS e cuDNN instalados
- **Porta padrão 8000**: Configuração no código (`main.py: uvicorn.run(... port=8000)`)