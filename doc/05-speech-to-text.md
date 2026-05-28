# Speech-to-Text (STT) — Whisper Tiny

## Visão Geral

O módulo `sidecar/stt.py` implementa a transcrição de áudio para texto usando o **faster-whisper**, uma versão otimizada do modelo Whisper da OpenAI. O sistema é configurado para português brasileiro com fallback automático GPU→CPU.

## Classe Transcriber (`stt.py`)

### Construtor

```python
class Transcriber:
    def __init__(self, model_size="tiny", device="cuda", compute_type="float16"):
        self.model_size = model_size
        self.device = device
        self.compute_type = compute_type
        self.model = None
        self._initialize_model()
```

| Parâmetro | Padrão | Descrição |
|-----------|--------|-----------|
| `model_size` | `"tiny"` | Modelo Whisper (mais pequeno e rápido) |
| `device` | `"cuda"` | Dispositivo de inferência (`"cuda"` ou `"cpu"`) |
| `compute_type` | `"float16"` | Tipo de precisão da computação |

### Inicialização com Fallback (`_initialize_model()`)

```python
def _initialize_model(self):
    try:
        self.model = WhisperModel(self.model_size, device=self.device, compute_type=self.compute_type)
        logger.info("WhisperModel ready.")
    except Exception as e:
        logger.error(f"Failed to initialize WhisperModel with CUDA: {e}")
        self._fallback_to_cpu()

def _fallback_to_cpu(self):
    logger.info("Falling back to CPU initialization.")
    self.device = "cpu"
    self.compute_type = "int8"
    self.model = WhisperModel(self.model_size, device="cpu", compute_type="int8")
```

**Fluxo de inicialização:**
1. Tenta carregar o modelo com CUDA (GPU acelerada)
2. Se falhar → muda para CPU com `compute_type='int8'` (quantizado, mais rápido em CPU)

### Método Transcribe (`transcribe()`)

```python
def transcribe(self, audio_bytes):
    try:
        if self.model is None:
            self._initialize_model()
        
        audio_file = io.BytesIO(audio_bytes)
        segments, info = self.model.transcribe(audio_file, beam_size=5, language="pt")
        text = " ".join([segment.text for segment in segments]).strip()
        return text
    except Exception as e:
        logger.error(f"Transcription error: {e}")
        if self.device == "cuda":
            self._fallback_to_cpu()
            return self.transcribe(audio_bytes)  # Retry once with CPU
        return ""
```

**Detalhes da transcrição:**
- Recebe `audio_bytes` → bytes brutos do arquivo de áudio
- Cria um `BytesIO` para o modelo (espera um stream)
- Configuração: `beam_size=5`, `language="pt"` (força detecção PT-BR)
- Junta todos os segmentos com espaço entre eles
- Em caso de erro em CUDA, faz fallback automático e retry

## Modelo Utilizado — Whisper Tiny

| Característica | Valor |
|----------------|-------|
| **Modelo** | `tiny` |
| **Tamanho do modelo** | ~39 MB |
| **Parâmetros** | ~39 milhões |
| **Velocidade de inferência** | Muito rápida (~0.1-0.5s em GPU) |
| **Precisão** | Moderada (adequado para conversas curtas e claras) |

O modelo `tiny` foi escolhido por ser o mais rápido, ideal para um assistente interativo que precisa de resposta imediata. Para uso em produção com maior precisão, pode-se trocar para `base`, `small` ou `medium`.

## Endpoints e Fluxo Completo

### 1. No Main (FastAPI) — `sidecar/main.py`

```python
@app.post("/stt")
async def speech_to_text(audio: UploadFile = File(...)):
    audio_bytes = await audio.read()
    if not audio_bytes or len(audio_bytes) < 100:
        return {"text": ""}
    text = stt_engine.transcribe(audio_bytes)
    return {"text": text}
```

**Validação:** Rejeita arquivos com menos de 100 bytes (provavelmente não é áudio).

### 2. Chamado pelo Backend — `src/app/api/chat/sidecar.ts`

```typescript
export async function transcribeAudio(audioBlob: Blob, sidecarUrl: string): Promise<string> {
    const formData = new FormData();
    formData.append("audio", audioBlob, "audio.webm");
    const response = await fetch(`${sidecarUrl}/stt`, { method: "POST", body: formData });
    const result = await response.json();
    return result.text as string;
}
```

Esta função é chamada em `route.ts` quando chega uma requisição `multipart/form-data`.

### 3. Chamado pelo Hook — `src/hooks/use-speech.ts` (transcrição de revisão)

```typescript
const transcribeAudio = async (audioBlob: Blob): Promise<string> => {
    const formData = new FormData();
    formData.append("audio", audioBlob);
    const response = await fetch("/api/chat?only_stt=true", {...});
    return data.userText || "";
};
```

## Formatos de Áudio Aceitos

| Formato | Origem | Suporte |
|---------|--------|---------|
| **WebM** (default) | MediaRecorder API do navegador | Sim, padrão |
| **WAV/MP3/OGG** | Uploads diretos ou outros formatos | O Whisper suporta nativamente |

## Logs e Debugging

O módulo usa `logging` para registrar:
- Info ao iniciar: `"Attempting to initialize..."`, `"WhisperModel ready."`
- Erro no CUDA: `"Failed to initialize with CUDA"`
- Fallback: `"Falling back to CPU initialization"`, `"WhisperModel initialized successfully on CPU"`
- Transcrição concluída (no main.py): `"STT TRANSCRIPTION: {text}"`

## Configuração Específica para PT-BR

O parâmetro `language="pt"` forçado na transcrição garante que o modelo não perca tempo detectando o idioma e foca diretamente no português brasileiro. Isso melhora a precisão para falantes de PT-BR.

## Limitações Conhecidas do Modelo Tiny

| Limitação | Impacto |
|-----------|---------|
| Precisão menor que modelos maiores | Palavras mal pronunciadas podem ser transcritas incorretamente |
| Sem suporte a entidades (nomes próprios) | Nomes de pessoas/empresas podem não ser reconhecidos corretamente |
| Sem fine-tuning específico para PT-BR | Funciona, mas não otimizado exclusivamente para português |

## Otimizações CUDA Requeridas

Para melhor desempenho:
- `nvidia-cublas-cu12` (cuBLAS 12.x)
- `nvidia-cudnn-cu12` (cuDNN 8.x+)
- GPU NVIDIA com compute capability ≥ 3.5
- Driver CUDA 12.x instalado

## Exemplo de Uso Direto

```python
# Cria uma instância do Transcriber
transcriber = Transcriber()

# Transcreve áudio (bytes)
audio_bytes = open("recording.webm", "rb").read()
text = transcriber.transcribe(audio_bytes)
print(f"Transcrito: {text}")  # Ex: "Olá, como você está?"