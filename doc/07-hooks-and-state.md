# Hooks e Estado Global — React Hooks Customizados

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