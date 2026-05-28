# Componentes de Interface — UI Components

## Visão Geral

A interface usa **Shadcn/UI** (primitivos Radix UI + Tailwind CSS) como biblioteca principal de componentes. Todo o código segue as regras documentadas em `AI_RULES.md`.

## Estrutura de Componentes

```
src/components/
├── voice-interface.tsx          # Interface principal de voz
├── settings-modal.tsx           # Modal de configurações (4 abas)
├── tool-call-row.tsx            # Row colapsável para tool calls
├── made-with-dyad.tsx           # Footer com link "Made with Dyad"
└── ui/                          # Shadcn/UI components reutilizáveis
    ├── button.tsx
    ├── dialog.tsx
    ├── input.tsx
    ├── scroll-area.tsx
    ├── select.tsx
    ├── tabs.tsx
    ├── switch.tsx
    ├── badge.tsx
    ├── slider.tsx
    ├── checkbox.tsx
    ├── sonner.tsx
    ├── label.tsx
    └── ...
```

---

## `VoiceInterface` — Componente Principal (`src/components/voice-interface.tsx`)

O componente central que o usuário vê ao acessar a aplicação. Renderiza uma interface completa de assistente de voz em tela cheia.

### Estrutura do Layout

```
┌──────────────────────────────────────┐
│  HEADER                              │
│  Voice AI Assistant                  │
│  GPU-Accelerated Conversational...   │  [Settings button]
├──────────────────────────────────────┤
│                                      │
│  CHAT AREA (ScrollArea)              │
│  ┌─────────────────┐                 │
│  │ AI: Olá, ...    │                 │
│  │                 │                 │
│  │ You: Como vai?  │                 │
│  └─────────────────┘                 │
│                                      │
│  ┌────────────────────────────────┐   │
│  │ [tool_icon] web_search  312ms ▶│  │  ← ToolCallRow (colapsável)
│  └────────────────────────────────┘   │
│                                      │
│  ┌────────────────────────────────┐   │
│  │ Review Transcription           │   │
│  │ [TextArea editable]            │   │
│  │ [Clear] [Send]                 │   │
│  └────────────────────────────────┘   │
│                                      │
│  [Processing...]                     │
├──────────────────────────────────────┤
│  CONTROLS                            │
│  [🗑 Clear]  [⏹ STOP / ● MIC]         │
│              RECORDING...            │
│          ░░░░░ (animated bars)       │
└──────────────────────────────────────┘
```

### Estados e Dados

| Estado | Origem | Descrição |
|--------|--------|-----------|
| `isRecording` | `useSpeech` | Controla estado visual do botão mic |
| `isProcessing` | `useSpeech` | Mostra "Processing..." + spinner |
| `messages` | `useSpeech` | Mensagens exibidas no chat |
| `toolCalls` | `useSpeech` | Tool call entries para ToolCallRow |
| `clearHistory` | `useSpeech` | Apaga conversa e localStorage |
| `reviewText` | estado local | Texto sendo revisado antes do envio |

### Tool Call Rows

Renderizados abaixo das mensagens de chat quando `showChatHistory = true`:

```tsx
{showChatHistory && toolCalls.length > 0 && (
    <div className="space-y-2 mr-auto w-full max-w-[85%]">
        {toolCalls.map((tc) => (
            <ToolCallRow key={tc.id} call={tc} />
        ))}
    </div>
)}
```

### Botão de Limpar Histórico

Aparece quando há mensagens e o mic não está ativo:

```tsx
{messages.length > 0 && !isRecording && !isProcessing && (
    <Button variant="ghost" size="sm" onClick={clearHistory}>
        <Trash2 className="w-4 h-4 mr-1" /> Clear
    </Button>
)}
```

### Exibição de Mensagens — Dois Modos

Dependendo da configuração `showChatHistory`:

**Modo histórico completo (`showChatHistory = true`):**
- Todas as mensagens visíveis em scroll vertical
- User à direita, AI à esquerda (como WhatsApp/iMessage)
- Cada mensagem tem label "You" ou "AI" acima

**Modo minimalista (`showChatHistory = false`):**
- Exibe apenas a última interação centralizada na tela
- Estilo "foco": grande e destacado
- "You said: [texto]" ou "AI Response: [texto]"

### Botão de Gravação (Mic)

```tsx
<Button
    onClick={handleMicClick}
    className={cn(
        "w-20 h-20 rounded-full transition-all duration-200",
        isRecording 
            ? "bg-signature-coral scale-110 shadow-lg" 
            : "bg-primary"
    )}
>
    {isRecording ? <StopCircle /> : <Mic />}
</Button>
```

**Estados:**
| Estado | Cor | Efeito | Ícone |
|--------|-----|--------|-------|
| **Gravando** | `signature-coral` (vermelho suave) | Escala 1.1x + sombra | StopCircle |
| **Pronto** | `primary` (azul primário) | Normal | Mic |
| **Processing** | Disabled, cor primária | Desabilitado | — |

### Indicador de Gravação (Barras Animadas)

```tsx
{isRecording && (
    <div className="flex space-x-1 items-center h-4">
        {[...Array(5)].map((_, i) => (
            <div style={{ 
                height: `${Math.random() * 100}%`,
                animationDelay: `${i * 0.1}s`
            }} />
        ))}
    </div>
)}
```

Cria um efeito de equalizador visual com 5 barras animando em sequência.

### Área de Review STT (`reviewText !== null`)

Quando o toggle "Review Transcription" está ativado:
1. Gravação para → transcreve via `/api/chat?only_stt=true`
2. Exibe textarea editável no topo do chat (com fundo `bg-canvas`)
3. Botões "Clear" e "Send" para cancelar ou confirmar
4. Ao enviar, adiciona ao histórico como mensagem user

---

## `ToolCallRow` — Row de Ferramenta (`src/components/tool-call-row.tsx`)

Componente colapsável que exibe o estado de uma ferramenta chamada pelo LLM.

### Estados Visuais

| Estado | Indicador | Clicável |
|--------|-----------|---------|
| **Em execução** | `Loader2` animado (spinner) | Não |
| **Concluído** | `Wrench` + duração (ex: `312ms`) | Sim |
| **Erro** | `AlertCircle` vermelho | Sim |

### Label de Origem MCP

```typescript
const label = call.mcpServer ? `${call.mcpServer} / ${call.name}` : call.name;
// Ex: "n8n / Calculator" ou "web_search"
```

### Conteúdo Expandido

- **Arguments** — JSON formatado dos argumentos enviados à ferramenta
- **Result** — Texto bruto retornado pela ferramenta (ou mensagem de erro)

---

## `SettingsModal` — Modal de Configurações (`src/components/settings-modal.tsx`)

Modal com **4 abas** (`Tabs` do Shadcn/UI):

```
┌──────────────────────────────────┐
│  [API] [Tools] [MCP] [Behavior]  │
├──────────────────────────────────┤
│  [conteúdo da aba ativa]         │
│                                  │
│              [Save Changes]      │
└──────────────────────────────────┘
```

### Aba: API

| Campo | Tipo | Descrição |
|-------|------|-----------|
| **Server URL** | Input text | Base URL do LLM (OpenAI-compatible) |
| **API Key** | Input password | Chave de autenticação |
| **Model** | Select dropdown + botão 🔄 | Modelo LLM ativo |

Fetch de modelos via `GET ${apiUrl}/models` (padrão OpenAI `/models`).

### Aba: Tools

- Checkboxes para habilitar/desabilitar ferramentas built-in: `time_date`, `calculator`, `web_search`
- Lista as ferramentas MCP disponíveis com nomes descobertos via `/api/mcp/probe`

### Aba: MCP

- Lista de servidores MCP configurados com status de conectividade
- **Status badge** por servidor:
  - `Loader2` "Testing…" — probe em andamento
  - `CheckCircle2` verde "Connected · N tools" — conectado
  - `XCircle` vermelho "Error: ..." — falha de conexão
- Chips com nomes das ferramentas descobertas
- Botão 🔄 para re-testar manualmente
- Formulário para adicionar novo servidor (name, transport, URL/command)

### Aba: Behavior

| Campo | Tipo | Default | Descrição |
|-------|------|---------|-----------|
| **Review Transcription** | Switch | `false` | Revisão antes do envio ao LLM |
| **Show Chat History** | Switch | `true` | Histórico completo ou apenas último |
| **Max Loop** | Slider (1–50) | `20` | Limite de iterações do loop agentico |

### Fetch de Modelos Dinâmico (`fetchModels()`)

```typescript
---

## `MadeWithDyad` (`src/components/made-with-dyad.tsx`)

Componente simples — link footer para `https://www.dyad.sh/`:

```tsx
<a href="https://www.dyad.sh/" target="_blank" rel="noopener noreferrer">
    Made with Dyad
</a>
```

---

## Shadcn/UI Components Utilizados

| Componente | Arquivo | Uso no Projeto |
|------------|---------|----------------|
| `Button` | `/ui/button.tsx` | Botões de controle, ações do modal |
| `Dialog` + `DialogContent` | `/ui/dialog.tsx` | Modal SettingsModal |
| `Input` | `/ui/input.tsx` | Campos de texto no settings |
| `Select` | `/ui/select.tsx` | Seleção de modelos LLM |
| `ScrollArea` | `/ui/scroll-area.tsx` | Chat scrollable com scroll oculto |
| `Switch` | `/ui/switch.tsx` | Toggles em SettingsModal |
| `Textarea` | `/ui/textarea.tsx` | Review STT (textarea editável) |
| `Label` | `/ui/label.tsx` | Labels dos formulários |
| `Sonner` (`Toaster`) | `/ui/sonner.tsx` | Toasts de notificação |

---

## Design System — Variáveis e Tokens CSS

O projeto usa classes Tailwind com tokens customizados definidos em `globals.css`:

| Token | Uso |
|-------|-----|
| `bg-canvas`, `text-ink`, `text-muted` | Fundo principal e textos |
| `bg-surface-soft`, `border-hairline` | Superfícies elevadas e bordas finas |
| `bg-primary`, `text-on-primary` | Cor primária (azul) para ações |
| `bg-signature-coral`, `text-error` | Cor de destaque (vermelho/coral) |
| `text-display-*`, `text-title-*`, `text-body-md`, `text-caption` | Tipografia hierárquica |

### Fontes Utilizadas

- **Sans**: Geist Sans (`--font-geist-sans`) — textos principais
- **Mono**: Geist Mono (`--font-geist-mono`) — código/monospace (não usado diretamente, mas disponível)