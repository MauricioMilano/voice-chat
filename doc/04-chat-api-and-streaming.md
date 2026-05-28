# API de Chat e Streaming — Módulos do Backend

## Visão Geral

O backend do chat foi refatorado em **quatro módulos independentes** dentro de `src/app/api/chat/`. Cada módulo tem uma responsabilidade única, tornando o código testável e extensível.

```
src/app/api/chat/
├── route.ts        # Orquestrador slim — recebe requisição, aciona pipeline
├── config.ts       # resolveConfig() — lê cookies e env
├── sidecar.ts      # transcribeAudio() e synthesizeText()
├── pipeline.ts     # runAgenticPipeline() — loop agentic + streaming NDJSON
└── tools/
    ├── index.ts        # buildToolRegistry(), executeTool()
    ├── time-date.ts    # Ferramenta de data/hora
    ├── calculator.ts   # Calculadora segura (mathjs)
    ├── web-search.ts   # Busca DuckDuckGo
    └── mcp-manager.ts  # Conexão e execução de ferramentas MCP
```

Há também um endpoint auxiliar:
```
src/app/api/mcp/probe/route.ts  # POST /api/mcp/probe — testa conectividade de servidores MCP
```

---

## `config.ts` — Resolução de Configuração

Exporta `resolveConfig()` que lê **cookies** (definidos pelo frontend via `saveSettings()`) com fallback para variáveis de ambiente:

```typescript
export interface AppConfig {
  apiUrl: string;        // URL completa da endpoint de completions
  apiKey: string | undefined;
  model: string;
  sidecarUrl: string;    // URL do Python sidecar (default: http://localhost:8000)
}

export async function resolveConfig(): Promise<AppConfig>
```

| Cookie | Env Var | Default |
|--------|---------|---------|
| `api_url` | `OPENAI_API_URL` | `https://api.openai.com/v1/chat/completions` |
| `api_key` | `OPENAI_API_KEY` | — |
| `api_model` | `LLM_MODEL` | `gpt-3.5-turbo` |
| — | `SIDECAR_URL` | `http://localhost:8000` |

A URL base é completada automaticamente com `/chat/completions` se não incluir esse sufixo.

---

## `sidecar.ts` — Comunicação com o Sidecar Python

Dois helpers que abstraem as chamadas HTTP ao sidecar:

```typescript
// Envia áudio WebM → retorna texto transcrito
transcribeAudio(audioBlob: Blob, sidecarUrl: string): Promise<string>

// Envia texto → retorna áudio WAV codificado em base64
synthesizeText(text: string, sidecarUrl: string): Promise<string>
```

`synthesizeText` faz internamente: `fetch /tts` → `blob` → `arrayBuffer` → `Buffer.from(...).toString("base64")`.

---

## `route.ts` — Orquestrador Slim (`POST /api/chat`)

Responsabilidade única: receber a requisição, chamar STT (se áudio), montar o array de mensagens e iniciar o pipeline.

### Suporte a Dois Content Types

| Content-Type | Comportamento |
|---|---|
| `multipart/form-data` | Extrai blob de áudio → `transcribeAudio()` → pipeline |
| `application/json` | Lê `text`, `history`, `mcpServers`, `maxLoop`, `enabledTools` do body |

### Parâmetro de Query: `only_stt`

Se `?only_stt=true`, retorna apenas `{ userText }` após STT sem chamar o LLM (modo revisão de transcrição).

### Corpo da Requisição JSON

```typescript
{
  text: string;                   // Texto do usuário
  history?: Message[];            // Histórico de mensagens (inclui system message)
  mcpServers?: MCPServerConfig[]; // Servidores MCP habilitados
  maxLoop?: number;               // Limite de iterações (default: 20)
  enabledTools?: string[];        // Ferramentas ativas (default: todos os built-ins)
}
```

### Sistema Prompt

O sistema prompt é fixo em `route.ts` e força respostas em português sem Markdown:

```typescript
const SYSTEM_MESSAGE: Message = {
  role: "system",
  content:
    "Você é um assistente de IA conversacional... Responda sempre em Português (Brasil).\n\n" +
    "### REGRAS CRÍTICAS PARA VOZ:\n" +
    "1. NUNCA use Markdown...\n" +
    "2. Responda em texto simples e fluido...",
};
```

### Headers da Resposta

```http
Content-Type: application/x-ndjson
Cache-Control: no-cache
Connection: keep-alive
```

---

## `pipeline.ts` — Loop Agentico (`runAgenticPipeline`)

O pipeline executa um **loop multi-iteração** dentro de uma única requisição HTTP:

```
Iteração 1: LLM → finish_reason="tool_calls"
  → executa ferramentas
  → emite eventos tool_call + tool_result no stream
  → adiciona resultados ao histórico
Iteração 2: LLM → finish_reason="stop"
  → faz TTS chunk a chunk
  → emite eventos text no stream
  → emite evento final
```

### Controle do Loop

- Máximo de `maxLoop` iterações (enviado pelo cliente, default 20)
- TTS **apenas** na última iteração (`finish_reason = "stop"`)
- Iterações com `tool_calls` são silenciosas — nenhum áudio gerado

### Sanitização para TTS (`sanitizeForTTS`)

```typescript
function sanitizeForTTS(text: string): string {
  return text
    .replace(/(\*\*|\*|__|_|#|`|\[.*?\]\(.*?\))/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
```

### Chunking Inteligente para TTS

| Critério | Condição |
|----------|----------|
| **Hard Break** | `.` `!` `?` `\n` — emite imediatamente |
| **Soft Break** | `,` `;` `:` `—` AND chunk > 50 chars |
| **Fallback Break** | Espaço AND chunk > 100 chars |

---

## Formato de Resposta NDJSON — Eventos Tipados

O stream emite linhas NDJSON com um campo `type` discriminante:

### `type: "text"`
```json
{ "type": "text", "text": "Olá, como posso ajudar?", "audio": "<base64 WAV>" }
```

### `type: "tool_call"`
```json
{ "type": "tool_call", "id": "call_abc", "name": "web_search", "args": { "query": "..." }, "mcpServer": "n8n" }
```
> `mcpServer` presente apenas para ferramentas vindas de um servidor MCP.

### `type: "tool_result"`
```json
{ "type": "tool_result", "id": "call_abc", "name": "web_search", "result": "...", "durationMs": 312, "isError": false }
```

### `type: "final"`
```json
{ "type": "final" }
```
Indica que o pipeline concluiu com sucesso.

### `type: "error"`
```json
{ "type": "error", "message": "..." }
```

---

## `tools/` — Registro de Ferramentas

### `index.ts` — API pública

```typescript
// Monta lista de schemas para enviar ao LLM
buildToolRegistry(enabledTools, mcpServers): Promise<{ tools: ToolDefinition[] }>

// Roteia execução para a ferramenta correta (built-in ou MCP)
executeTool(name, args, mcpServers): Promise<{ result: string; mcpServer?: string }>
```

### Ferramentas Built-in

| Nome | Arquivo | Descrição |
|------|---------|-----------|
| `time_date` | `time-date.ts` | Data/hora atual em ISO 8601 + timezone |
| `calculator` | `calculator.ts` | Avalia expressões matemáticas via `mathjs` (sem `eval`) |
| `web_search` | `web-search.ts` | Busca no DuckDuckGo via `duck-duck-scrape`, retorna top 5 resultados |

### `mcp-manager.ts` — Ferramentas MCP

- Conecta a servidores MCP sob demanda e mantém cache de conexões no processo Node.js
- Suporta transportes: `stdio` (StdioClientTransport), `sse` (SSEClientTransport), `streamable-http` (StreamableHTTPClientTransport)
- `getMCPToolSchemas(servers)` — lista ferramentas de todos os servidores conectados
- `executeMCPTool(name, args, servers)` — executa ferramenta no servidor MCP correto

---

## Endpoint Auxiliar: `POST /api/mcp/probe`

Testa a conectividade de um servidor MCP e lista suas ferramentas, usado pela UI de configurações:

```typescript
// Requisição
{ id, name, transport, url?, command?, args?, enabled }

// Resposta
{ ok: boolean, tools: Array<{ name: string, description?: string }>, error?: string }
```

Servidores `stdio` retornam `{ ok: false, error: "stdio servers are tested at conversation time" }`.

---

## Tratamento de Erros

| Cenário | Comportamento |
|---------|--------------|
| STT falha | `NextResponse.json({ error: "STT failed" }, { status: 400 })` |
| Nenhum texto detectado | Retorna `{ text: "", response: "I couldn't hear you clearly.", audio: null }` |
| TTS falha durante streaming | Continua sem áudio (enfileira evento text com `audio: ""`) |
| Erro geral | `NextResponse.json({ error: "Internal Server Error" }, { status: 500 })` |