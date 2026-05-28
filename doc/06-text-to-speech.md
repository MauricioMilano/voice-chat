# Text-to-Speech (TTS) — Piper PT-BR

## Visão Geral

O módulo `sidecar/tts.py` implementa síntese de voz com o **Piper**, um motor TTS neural de código aberto especializado em português brasileiro. Usa o modelo `pt_BR-faber-medium.onnx`.

## Classe Synthesizer (`tts.py`)

### Construtor e Carregamento do Modelo

```python
class Synthesizer:
    def __init__(self):
        self.current_dir = os.path.dirname(os.path.abspath(__file__))
        self.model_path = os.path.join(self.current_dir, "pt_BR-faber-medium.onnx")
        self.config_path = os.path.join(self.current_dir, "pt_BR-faber-medium.onnx.json")
        
        if not os.path.exists(self.model_path):
            print(f"CRITICAL: TTS model file not found at {self.model_path}")
            self.voice = None
        else:
            actual_config = self.config_path if os.path.exists(self.config_path) else None
            self.voice = PiperVoice.load(self.model_path, config_path=actual_config)
```

**Arquivos necessários:**
| Arquivo | Tamanho Aprox. | Função |
|---------|----------------|--------|
| `pt_BR-faber-medium.onnx` | ~160 MB | Modelo ONNX do Piper (pesos da rede neural) |
| `pt_BR-faber-medium.onnx.json` | ~2 KB | Configuração de hiperparâmetros (taxa de amostragem, voz, etc.) |

### Método Synthesize (`synthesize()`)

```python
def synthesize(self, text):
    if not self.voice:
        return io.BytesIO(b"")
    
    output_buffer = io.BytesIO()
    try:
        with wave.open(output_buffer, "wb") as wav_file:
            self.voice.synthesize_wav(text, wav_file)
        output_buffer.seek(0)
        return output_buffer
    except Exception as e:
        print(f"TTS Synthesis Exception: {e}")
        return io.BytesIO(b"")
```

**Detalhes da síntese:**
- Usa `synthesize_wav()` (não o método CLI, que tem problemas no Windows)
- Gera arquivo WAV em memória (`io.BytesIO`)
- Retorna stream seek(0) para leitura pelo FastAPI StreamingResponse
- Em erro, retorna buffer vazio

## Modelo Utilizado — Piper PT-BR Faber Medium

| Característica | Valor |
|----------------|-------|
| **Modelo** | `pt_BR-faber-medium` |
| **Framework** | ONNX Runtime (cross-platform) |
| **Idioma** | Português (Brasil) |
| **Voz** | Faber — voz masculina natural |
| **Taxa de amostragem** | 16 kHz (mono, 16-bit PCM) |
| **Qualidade** | Boa para conversação diária |

## Endpoints e Fluxo Completo

### 1. No Main (FastAPI) — `sidecar/main.py`

```python
@app.post("/tts")
async def text_to_speech(data: dict):
    text = data.get("text", "")
    if not text:
        return {"error": "No text provided"}, 400
    
    audio_stream = tts_engine.synthesize(text)
    return StreamingResponse(audio_stream, media_type="audio/wav")
```

**Detalhes importantes:**
- Recebe JSON `{text}` no body
- Retorna um **stream contínuo** de WAV (`StreamingResponse`)
- O cliente Next.js converte esse stream em blob → arrayBuffer → base64

### 2. Chamado pelo Backend — `src/app/api/chat/sidecar.ts`

```typescript
export async function synthesizeText(text: string, sidecarUrl: string): Promise<string> {
    const response = await fetch(`${sidecarUrl}/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
    });
    const blob = await response.blob();
    const arrayBuffer = await blob.arrayBuffer();
    return Buffer.from(arrayBuffer).toString("base64");
}
```

**Fluxo de conversão:**
1. StreamingResponse (FastAPI) → blob (JavaScript)
2. blob → arrayBuffer (buffer binário)
3. arrayBuffer → base64 (string para enviar no evento NDJSON `{type:"text", audio}`)

Esta função é chamada em `pipeline.ts` para cada chunk de texto do LLM durante a fase de síntese (somente na iteração final com `finish_reason = "stop"`).

### 3. Reprodução no Cliente — `src/hooks/use-speech.ts`

```typescript
const playAudio = useCallback(async (base64Audio: string) => {
    audioQueueRef.current.push(base64Audio);
    processAudioQueue();
}, [processAudioQueue]);

// No processAudioQueue():
const source = audioContext.createBufferSource();
source.connect(audioContext.destination);
source.start(0);
```

**Pipeline de playback:**
- Fila `audioQueueRef` armazena base64 pendentes
- Cada chunk é decodificado via `decodeAudioData()` (Web Audio API)
- Toca automaticamente após o anterior terminar (`onended`)
- Suporte a `stopPlayback()` para cancelar qualquer áudio em progresso

## Formatos de Saída do Piper

| Formato | Taxa de Amostragem | Bits | Canais | Codificação |
|---------|-------------------|------|--------|-------------|
| **WAV** (padrão) | 16,000 Hz | 16-bit | Mono | PCM sem compactação |

## Fluxo Completo do TTS

```
[Texto LLM] → sanitizeForTTS() → POST /tts (JSON body)
    ↓
[Synthesizer.synthesize()] → cria WAV em memória
    ↓
FastAPI StreamingResponse(media_type="audio/wav")
    ↓
Next.js route.ts: blob → arrayBuffer → base64
    ↓
NDJSON ao cliente: { text, audio: "base64..." }
    ↓
use-speech.ts: AudioContext.decodeAudioData() → playback via source.start(0)
```

## Sanitização Pré-TTS (`sanitizeForTTS()` no route.ts)

Antes de sintetizar, o texto é limpo para evitar artefatos na voz:

| Padrão | Remove | Razão |
|--------|--------|-------|
| `**`, `_`, `#` | Markdown (negrito, itálico, cabeçalhos) | O TTS não deve ler símbolos literais |
| `` ` `` | Backticks e código inline | Evita leitura de acentos graves |
| `[...](...)` | Links Markdown | Evita leitura de URLs/URLs |
| `\s+` (múltiplos espaços) | Espaços múltiplos | Normalização para fala natural |

## Limitações do Piper

| Limitação | Impacto |
|-----------|---------|
| Não suporta SSML | Sem controle sobre prosódia, pausa ou entonação via marcação |
| Um único modelo de voz | Apenas a voz "Faber" — não há múltiplas vozes disponíveis por padrão |
| Texto longo pode demorar | Para textos muito grandes (>200 chars), o TTS é mais lento |
| Sem suporte nativo a emojis | Emojis podem causar comportamento imprevisível na síntese |

## Observações de Performance

- **Modelo carregado uma vez** no startup do servidor (não recria por request)
- **Latência típica**: ~100-300ms para chunks curtos (~20-50 caracteres)
- **Memória RAM**: ~200-400MB com o modelo carregado
- **CPU vs GPU**: Piper roda em CPU (não requer GPU), embora CUDA seja necessário para Whisper STT

## Exemplo de Uso Direto

```python
synthesizer = Synthesizer()  # Carrega o modelo PT-BR Faber

# Sintetiza texto
audio_stream = synthesizer.synthesize("Olá, como posso ajudar você hoje?")

# O stream retornado é um io.BytesIO com WAV pronto para leitura
wav_data = audio_stream.read()