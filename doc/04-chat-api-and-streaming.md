# API de Chat e Streaming (`src/app/api/chat/route.ts`)

## Visão Geral

O arquivo `route.ts` é o **orquestrador principal** que conecta o frontend ao LLM externo (OpenAI/LM Studio) através do Voice Sidecar Python. Ele recebe áudio ou texto, transcreve via STT, envia para o LLM e retorna stream de texto e áudio sintetizado.

## Endpoint `POST /api/chat`

### Suporte a Dois Content Types

1. **`multipart/form-data`** — Áudio do microfone
2. **`application/json`** — Texto digitado pelo usuário (via review STT ou input direto)

### Parâmetro de Query: `only_stt`

- Se `?only_stt=true`, retorna apenas o texto transcrito sem processar via LLM
- Usado quando o usuário quer revisar a transcrição antes de enviar ao assistente

## Fluxo Completo — Entrada por Áudio

```
1. Recebe audio (multipart/form-data)
2. POST /stt → sidecar retorna { text: "O que você disse" }
3. Se only_stt=true → retorna { userText }
4. POST chat/completions → LLM externo com stream:true
5. Para cada chunk do LLM que atinge break point:
   - Sanitiza o texto (remove markdown)
   - POST /tts → sidecar retorna audio blob
   - Envia ao cliente: { text, audio: base64 }
6. No final do stream: envia isFinal=true
```

## Fluxo Completo — Entrada por Texto

```
1. Recebe JSON { text: "texto digitado" }
2. Salva como mensagem user no estado local
3. POST chat/completions → LLM externo com stream:true
4. Mesmo fluxo de TTS que áudio
```

## Sistema Prompt (`route.ts` linhas 80-87)

O sistema prompt garante que o LLM responda em português e **nunca use Markdown**, pois o texto será sintetizado por voz:

```python
"Você é um assistente de IA conversacional prestativo e amigável. Responda sempre em Português (Brasil).\n\n" +
"### REGRAS CRÍTICAS PARA VOZ:\n" +
"1. NUNCA use Markdown (sem negrito, itálico, listas com símbolos ou hashtags).\n" +
"2. Responda em texto simples e fluido, como se estivesse falando.\n" +
"3. Para listas, use palavras de transição como 'primeiro', 'em seguida', 'por fim'.\n" +
"4. Escreva números e símbolos por extenso quando for mais natural."
```

## Sanitização para TTS (`sanitizeForTTS()`)

Função que remove marcadores Markdown do texto antes de sintetizar:

```typescript
function sanitizeForTTS(text: string): string {
  return text
    .replace(/(\*\*|\*|__|_|#|`|\[.*?\]\(.*?\))/g, "") // Remove markdown
    .replace(/\s+/g, " ")                                 // Normaliza espaços
    .trim();
}
```

## Chunking Inteligente para TTS (`route.ts` linhas 125-131)

O sistema decide quando sintetizar cada chunk do LLM com base em critérios:

| Critério | Condição |
|----------|----------|
| **Hard Break** | `.` `!` `?` `\n` (quebra forte, sempre) |
| **Soft Break** | `,` `;` `:` ou `—` AND texto acumulado > 50 chars |
| **Fallback Break** | Espaço (`\s`) AND texto acumulado > 100 chars |

## Formato de Resposta NDJSON

O stream retorna linhas no formato **NDJSON** (Newline-Delimited JSON):

```json
{"text": "Olá", "audio": "base64...", "isFinal": false}
{"text": " como posso ajudar?", "audio": "base64...", "isFinal": true}
```

### Estrutura de cada linha:

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `text` | string | Texto sintetizado (parcial ou final) |
| `audio` | string | Audio codificado em base64 (opcional, pode ser vazio se TTS falhar) |
| `isFinal` | boolean | Indica o fim do stream (`true` no último chunk) |

### Headers da Resposta

```http
Content-Type: application/x-ndjson
Cache-Control: no-cache
Connection: keep-alive
```

## Variáveis de Configuração (via Cookies ou Env)

| Cookie / Env | Default | Uso |
|-------------|---------|-----|
| `api_url` (`OPENAI_API_URL`) | `https://api.openai.com/v1/chat/completions` | URL base do LLM |
| `api_key` (`OPENAI_API_KEY`) | *obrigatório* | Chave de autenticação do LLM |
| `api_model` (`LLM_MODEL`) | `gpt-3.5-turbo` | Modelo a usar |

A URL base é completada automaticamente com `/chat/completions`.

## Tratamento de Erros

- **STT falha**: Retorna `{ error: "STT failed" }` (status 400)
- **LLM falha ou retorna body vazio**: Lança erro no stream
- **TTS falha durante o streaming**: Log do erro, continua sem silenciar a resposta
- **Erros não categorizados**: Retorna `{ error: "Internal Server Error" }` (status 500)

## Consumo no Frontend (`use-speech.ts`)

O cliente faz `fetch("/api/chat", ...)` e usa `ReadableStream.getReader()` para parsear o stream linha a linha:

1. Bufferiza chunks do stream
2. Separa por quebras de linha (`\r?\n`)
3. Parseia cada linha como JSON
4. Para `data.text` → atualiza a mensagem no estado
5. Para `data.audio` → coloca na fila de playback via `playAudio()`