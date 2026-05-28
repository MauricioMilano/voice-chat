# Hooks e Estado Global — React Hooks Customizados

## Visão Geral

O projeto usa **React Context API** para estado global (configurações) e **custom hooks** para lógica de domínio (voz/gravação). Não há bibliotecas externas de gerenciamento de estado (Zustand, Redux, Jotai).

---

## `useSpeech` — Hook Principal de Voz (`src/hooks/use-speech.ts`)

O hook mais complexo do projeto. Gerencia toda a cadeia: gravação → transcrição → streaming → playback, além de histórico de conversa persistido e lista de tool calls.

### Estado Exposto

| Estado | Tipo | Descrição |
|--------|------|-----------|
| `isRecording` | `boolean` | Gravação ativa? |
| `isProcessing` | `boolean` | Processando resposta (LLM/TTS)? |
| `messages` | `{ role: string; content: string }[]` | Mensagens de exibição (UI) |
| `setMessages` | setter | Atualiza lista de mensagens |
| `history` | `Message[]` | Histórico completo em formato OpenAI (enviado ao LLM) |
| `toolCalls` | `ToolCallEntry[]` | Chamadas de ferramentas da sessão atual |

### Métodos Expostos

| Método | Descrição |
|--------|-----------|
| `startRecording()` | Inicia gravação via MediaRecorder API |
| `stopRecording()` | Para gravação e dispara processamento |
| `stopPlayback()` | Cancela áudio em playback (AudioContext) |
| `transcribeAudio(blob)` | Transcreve blob sem enviar ao LLM (modo revisão) |
| `sendAudioToBackend(blob)` | Envia audio → processa via `/api/chat` com streaming |
| `sendTextToBackend(text)` | Envia texto digitado → processa via `/api/chat` com streaming |
| `clearHistory()` | Apaga `voice_history` do localStorage e reseta todos os estados |

### Tipo `ToolCallEntry`

```typescript
export interface ToolCallEntry {
  id: string;
  name: string;
  args: unknown;
  mcpServer?: string;    // Nome do servidor MCP (se ferramenta MCP)
  result?: string;       // undefined enquanto em execução
  durationMs?: number;
  isError?: boolean;
}
```

### Histórico — Persistência em localStorage

```typescript
const HISTORY_KEY = "voice_history";
const MAX_HISTORY = 100;

// Carregado no mount via useEffect
// Salvo automaticamente após cada turno completo (evento "final")
// Apenas mensagens user/assistant são salvas (system message é omitida)
```

### Internais do Hook

#### Gravação de Áudio

```typescript
const startRecording = useCallback(async () => {
    stopPlayback();
    audioChunksRef.current = [];
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
    };
    mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size < 1000) return;  // Ignora gravações muito curtas
        if (options?.onStop) {
            options.onStop(audioBlob);
        } else {
            await sendAudioToBackend(audioBlob);
        }
    };
    mediaRecorder.start();
    setIsRecording(true);
}, [stopPlayback, options]);
```

#### Playback de Áudio (FIFO queue + AudioContext)

```typescript
// audioQueueRef: string[] → chunks base64 pendentes
// processAudioQueue() → dequeue → decode → createBufferSource → play
// onended callback: chama processAudioQueue() para o próximo
// stopPlayback(): para source atual e limpa fila
```

#### Corpo da Requisição (`sendTextToBackend`)

O hook envia o histórico completo + configurações em cada requisição:

```typescript
fetch("/api/chat", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    text: userMessage,
    history: [SYSTEM_MESSAGE, ...history],
    mcpServers: mcpServers.filter((s) => s.enabled),
    maxLoop,
    enabledTools,
  }),
});
```

#### Parsing do Stream — Eventos Tipados (`consumeStream`)

```typescript
while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";

    for (const line of lines) {
        const event = JSON.parse(line) as StreamEvent;

        if (event.type === "text") {
            assistantContent += event.text;
            setMessages(prev => ...);          // Atualiza UI em tempo real
            if (event.audio) await playAudio(event.audio);

        } else if (event.type === "tool_call") {
            setToolCalls(prev => [...prev, entry]);  // Mostra linha de ferramenta

        } else if (event.type === "tool_result") {
            setToolCalls(prev =>
                prev.map(tc => tc.id === event.id ? { ...tc, result, durationMs, isError } : tc)
            );

        } else if (event.type === "final") {
            // Salva turno completo no localStorage
            saveHistory([...updatedHistory]);
        }
    }
}
```

### Opções do Hook

```typescript
useSpeech({
    onStop: async (blob) => { ... }
});
```

| Opção | Tipo | Uso |
|-------|------|-----|
| `onStop` | `(blob: Blob) => void \| undefined` | Callback quando gravação para. Se definido, recebe o blob; se não, envia automaticamente ao backend |

---

## `useSettings` — Contexto Global de Configurações (`src/hooks/use-settings.tsx`)

### Interface do Contexto

```typescript
interface SettingsContextType {
    apiUrl: string;
    apiKey: string;
    model: string;
    reviewSTT: boolean;
    showChatHistory: boolean;
    maxLoop: number;           // Limite de iterações do loop agentico
    enabledTools: string[];    // Ferramentas built-in habilitadas
    mcpServers: MCPServerConfig[];  // Servidores MCP configurados

    setApiUrl, setApiKey, setModel, setReviewSTT, setShowChatHistory,
    setMaxLoop, setEnabledTools, setMcpServers,
    saveSettings: () => void;
}
```

### Estado Padrão

| Setting | Default | Descrição |
|---------|---------|-----------|
| `apiUrl` | `"http://localhost:1234/v1"` | URL do servidor LM Studio (default) |
| `apiKey` | `"lm-studio"` | Chave padrão para LM Studio local |
| `model` | `""` | Vazio (usa primeiro disponível) |
| `reviewSTT` | `false` | STT direto ao processar, sem revisão |
| `showChatHistory` | `true` | Mostra todas as mensagens ou apenas a última |
| `maxLoop` | `20` | Iterações máximas do loop agentico |
| `enabledTools` | `["time_date", "calculator", "web_search"]` | Todas as built-ins ativas |
| `mcpServers` | `[]` | Nenhum servidor MCP configurado |

### Persistência

```typescript
const saveSettings = () => {
    // Configurações gerais + ferramentas em "voice-ai-settings"
    localStorage.setItem("voice-ai-settings", JSON.stringify({
        apiUrl, apiKey, model, reviewSTT, showChatHistory, maxLoop, enabledTools
    }));

    // Servidores MCP em chave separada (gerenciados pelo modal MCP)
    localStorage.setItem("mcp_servers", JSON.stringify(mcpServers));

    // Cookies para leitura server-side (route.ts)
    document.cookie = `api_url=${apiUrl}; path=/`;
    document.cookie = `api_key=${apiKey}; path=/`;
    document.cookie = `api_model=${model}; path=/`;
    document.cookie = `review_stt=${reviewSTT}; path=/`;
    document.cookie = `show_chat_history=${showChatHistory}; path=/`;
};
```

### Carregamento Inicial

```typescript
useEffect(() => {
    const saved = localStorage.getItem("voice-ai-settings");
    if (saved) { /* restaura apiUrl, apiKey, model, maxLoop, enabledTools... */ }

    const savedMcp = localStorage.getItem("mcp_servers");
    if (savedMcp) setMcpServers(JSON.parse(savedMcp));
}, []);
```

### Provedor no Layout Root

```tsx
// src/app/layout.tsx
<SettingsProvider>
  {children}
  <Toaster position="top-center" />
</SettingsProvider>
```

---

## `src/lib/message-types.ts` — Tipos Compartilhados

Define os tipos de dados usados por todos os módulos:

```typescript
// Formato OpenAI de mensagem (union discriminada por role)
export type Message =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: ToolCall[] }
  | { role: "tool"; tool_call_id: string; name: string; content: string };

// Eventos do stream NDJSON
export type StreamEvent =
  | { type: "text"; text: string; audio: string }
  | { type: "tool_call"; id: string; name: string; args: unknown; mcpServer?: string }
  | { type: "tool_result"; id: string; name: string; result: string; durationMs: number; isError: boolean }
  | { type: "final" }
  | { type: "error"; message: string };

// Configuração de servidor MCP
export interface MCPServerConfig {
  id: string;
  name: string;
  transport: "stdio" | "sse" | "streamable-http";
  command?: string;   // Apenas stdio
  args?: string[];    // Apenas stdio
  url?: string;       // SSE e streamable-http
  enabled: boolean;
}
```

---

## Fluxo de Estado: Mensagens vs Configurações

| Tipo | Onde fica | Persistência | Escopo |
|------|----------|-------------|--------|
| **Mensagens de exibição** (`messages[]`) | Estado local `useSpeech` | `localStorage/voice_history` | Por sessão, restaurado no refresh |
| **Histórico LLM** (`history[]`) | Estado local `useSpeech` | `localStorage/voice_history` | Persistente |
| **Tool calls** (`toolCalls[]`) | Estado local `useSpeech` | Volátil (perde ao refresh) | Sessão da página |
| **Configurações** | Contexto `useSettings` | `localStorage/voice-ai-settings` + cookies | Persistente |
| **Servidores MCP** | Contexto `useSettings` | `localStorage/mcp_servers` | Persistente |

---

## Consumo nos Componentes

### No VoiceInterface (`src/components/voice-interface.tsx`)

```typescript
const {
    isRecording, isProcessing, messages, setMessages,
    toolCalls, clearHistory,
    startRecording, stopRecording, stopPlayback,
    transcribeAudio, sendAudioToBackend, sendTextToBackend,
} = useSpeech({ onStop });

const { reviewSTT, showChatHistory } = useSettings();
```

### No SettingsModal (`src/components/settings-modal.tsx`)

```typescript
const {
    apiUrl, setApiUrl, apiKey, setApiKey, model, setModel,
    maxLoop, setMaxLoop, enabledTools, setEnabledTools,
    mcpServers, setMcpServers,
    saveSettings,
} = useSettings();
```

## Visão Geral

O projeto usa **React Context API** para estado global (configurações) e **custom hooks** para lógica de domínio (voz/gravação). Não há bibliotecas externas de gerenciamento de estado (Zustand, Redux, Jotai).

---

## `useSpeech` — Hook Principal de Voz (`src/hooks/use-speech.ts`)

O hook mais complexo do projeto. Gerencia toda a cadeia: gravação → transcrição → streaming → playback.

### Estado Exposto

| Estado | Tipo | Descrição |
|--------|------|-----------|
| `isRecording` | `boolean` | Gravação ativa? |
| `isProcessing` | `boolean` | Processando resposta (LLM/TTS)? |
| `messages` | `{ role: string; content: string }[]` | Histórico de mensagens |
| `setMessages` | `(fn) => void` | Setter do histórico |

### Métodos Expostos

| Método | Descrição |
|--------|-----------|
| `startRecording()` | Inicia gravação via MediaRecorder API |
| `stopRecording()` | Para gravação e dispara processamento |
| `stopPlayback()` | Cancela áudio em playback (AudioContext) |
| `transcribeAudio(blob)` | Transcreve blob sem enviar ao LLM (modo revisão) |
| `sendAudioToBackend(blob)` | Envia audio → processa via `/api/chat` com streaming |
| `sendTextToBackend(text)` | Envia texto digitado → processa via `/api/chat` com streaming |

### Internais do Hook

#### Gravação de Áudio (linhas 76-112)

```typescript
const startRecording = useCallback(async () => {
    stopPlayback();                        // Cancela áudio anterior
    audioChunksRef.current = [];           // Reseta buffer
    
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mediaRecorder = new MediaRecorder(stream);
    
    mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
        }
    };

    mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (options?.onStop) {
            options.onStop(audioBlob);  // Callback para review ou envio direto
        } else {
            await sendAudioToBackend(audioBlob);
        }
    };

    mediaRecorder.start();
    setIsRecording(true);
}, [stopPlayback, options]);
```

#### Playback de Áudio (linhas 30-74)

Pipeline de playback com fila e `AudioContext`:

```typescript
// AudioQueueRef: string[] → base64 chunks pendentes
// CurrentAudioSourceRef: AudioBufferSourceNode | null → áudio atual tocando

const processAudioQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    
    isPlayingRef.current = true;
    const base64Audio = audioQueueRef.current.shift()!;
    
    // Decode: base64 → ArrayBuffer → AudioBuffer
    const binaryString = window.atob(base64Audio);
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
    }
    
    const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer);
    
    // Create source and connect to destination
    const source = audioContextRef.current.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(audioContextRef.current.destination);
    
    source.onended = () => {
        isPlayingRef.current = false;
        processAudioQueue();  // Próximo na fila
    };
    
    source.start(0);
    currentAudioSourceRef.current = source;
}, []);
```

**Características:**
- **FIFO queue**: Processa chunks em ordem de chegada
- **Cascading playback**: Toca automaticamente após o anterior (`onended` callback)
- **Single source**: Apenas um `AudioBufferSourceNode` ativo por vez (não há sobreposição)
- **Cancellation**: `stopPlayback()` para tudo e limpa a fila

#### Streaming de Resposta (linhas 122-193, 215-284)

Dois caminhos (`sendAudioToBackend` e `sendTextToBackend`) têm o mesmo fluxo de parsing:

```typescript
while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    // Bufferiza chunks do stream
    responseBuffer += decoder.decode(value, { stream: true });
    const lines = responseBuffer.split(/\r?\n/);
    responseBuffer = lines.pop() ?? "";  // Mantém parcial
    
    for (const line of lines) {
        if (!line.trim()) continue;
        try {
            const data = JSON.parse(line);
            
            if (data.text) {
                assistantContent += "...";
                setMessages(prev => [...]);  // Atualiza UI em tempo real
            }
            
            if (data.audio) {
                await playAudio(data.audio);  // Enfileira para playback
            }
        } catch (e) {}  // Ignora JSON parcial
    }
}
```

### Opções do Hook

```typescript
useSpeech({
    onStop: async (blob) => { ... }
});
```

| Opção | Tipo | Uso |
|-------|------|-----|
| `onStop` | `(blob: Blob) => void \| undefined` | Callback quando gravação para. Se definido, recebe o blob; se não, envia automaticamente ao backend |

---

## `useSettings` — Contexto Global de Configurações (`src/hooks/use-settings.tsx`)

### Interface do Contexto

```typescript
interface SettingsContextType {
    apiUrl: string;            // URL base da API (OpenAI/LM Studio)
    apiKey: string;            // Chave de autenticação
    model: string;             // Modelo LLM selecionado
    reviewSTT: boolean;        // Modo revisão STT?
    showChatHistory: boolean;  // Mostrar histórico completo?
    
    setApiUrl: (url: string) => void;
    setApiKey: (key: string) => void;
    setModel: (model: string) => void;
    setReviewSTT: (review: boolean) => void;
    setShowChatHistory: (show: boolean) => void;
    saveSettings: () => void;  // Persiste em localStorage + cookies
}
```

### Estado Padrão

| Setting | Default | Descrição |
|---------|---------|-----------|
| `apiUrl` | `"http://localhost:1234/v1"` | URL do servidor LM Studio (default) |
| `apiKey` | `"lm-studio"` | Chave padrão para LM Studio local |
| `model` | `""` | Vazio por padrão (usa primeiro disponível no `/models`) |
| `reviewSTT` | `false` | STT direto ao processar, sem revisão |
| `showChatHistory` | `true` | Mostra todas as mensagens ou apenas a última |

### Persistência Dupla

O hook salva configurações em **dois lugares** para acesso simultâneo no cliente e servidor:

```typescript
const saveSettings = () => {
    localStorage.setItem("voice-ai-settings", JSON.stringify({ ... }));
    
    // Cookies para leitura do server-side (route.ts)
    document.cookie = `api_url=${apiUrl}; path=/`;
    document.cookie = `api_key=${apiKey}; path=/`;
    document.cookie = `api_model=${model}; path=/`;
    document.cookie = `review_stt=${reviewSTT}; path=/`;
    document.cookie = `show_chat_history=${showChatHistory}; path=/`;
};
```

### Carregamento Inicial

O hook carrega configurações salvas do `localStorage` no primeiro render via `useEffect`:

```typescript
useEffect(() => {
    const saved = localStorage.getItem("voice-ai-settings");
    if (saved) {
        const parsed = JSON.parse(saved);
        setApiUrl(parsed.apiUrl || "http://localhost:1234/v1");
        // ...
    }
}, []);
```

### Provedor no Layout Root

O `SettingsProvider` é montado em `src/app/layout.tsx`:

```tsx
<SettingsProvider>
  {children}
  <Toaster position="top-center" />
</SettingsProvider>
```

Isso garante que **todo componente** na árvore possa acessar as configurações via `useSettings()`.

---

## Fluxo de Estado: Mensagens vs Configurações

| Tipo | Onde fica | Persistência | Escopo |
|------|----------|-------------|--------|
| **Mensagens** (`messages[]`) | Estado local do `useSpeech` (hook) | Volátil (perde ao refresh) | Sessão da página |
| **Configurações** | Contexto global via `useSettings` | localStorage + cookies | Persistente, compartilhado entre páginas |

---

## Consumo nos Componentes

### No VoiceInterface (`src/components/voice-interface.tsx`)

```typescript
const { isRecording, isProcessing, messages, setMessages, ... } = useSpeech({ onStop });
const { reviewSTT, showChatHistory } = useSettings();
```

- `useSpeech` fornece toda a lógica de gravação e streaming
- `useSettings` fornece o modo de exibição (revisão STT ou histórico)

### No SettingsModal (`src/components/settings-modal.tsx`)

```typescript
const { apiUrl, setApiUrl, apiKey, setApiKey, ... } = useSettings();
```

- Usa setters para atualizar valores do contexto em tempo real
- `saveSettings()` persiste e fecha o modal