"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings, RefreshCw, Loader2, Plus, Trash2, Wrench, CheckCircle2, XCircle } from "lucide-react";
import { useSettings } from "@/hooks/use-settings";
import { useAgents } from "@/hooks/use-agents";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import type { Message, MCPServerConfig, AgentProfile } from "@/lib/message-types";
import { nanoid } from "@/lib/utils";

const BUILTIN_TOOLS = [
  { id: "time_date", label: "Time & Date", description: "Returns current date, time, and timezone" },
  { id: "calculator", label: "Calculator", description: "Safe mathematical expression evaluator" },
  { id: "web_search", label: "Web Search", description: "DuckDuckGo search (top 5 results)" },
];

export function SettingsModal() {
  const {
    apiUrl, setApiUrl,
    apiKey, setApiKey,
    model, setModel,
    reviewSTT, setReviewSTT,
    showChatHistory, setShowChatHistory,
    displayMode, setDisplayMode,
    showStats, setShowStats,
    ttsEnabled, setTtsEnabled,
    maxLoop, setMaxLoop,
    enabledTools, setEnabledTools,
    mcpServers, setMcpServers,
    saveSettings,
  } = useSettings();
  const { agents, activeAgent, activeAgentId, updateAgent, addAgent, deleteAgent, selectAgent, memory } = useAgents();
  const [models, setModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<string[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(false);
  const [open, setOpen] = useState(false);

  // MCP server probe status
  type ServerStatus = { loading: boolean; ok?: boolean; tools: Array<{ name: string; description?: string }>; error?: string };
  const [serverStatuses, setServerStatuses] = useState<Record<string, ServerStatus>>({});

  const probeServer = async (server: MCPServerConfig) => {
    setServerStatuses((prev) => ({ ...prev, [server.id]: { loading: true, tools: [] } }));
    try {
      const res = await fetch("/api/mcp/probe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(server),
      });
      const data: { ok: boolean; tools: Array<{ name: string; description?: string }>; error?: string } = await res.json();
      setServerStatuses((prev) => ({ ...prev, [server.id]: { loading: false, ok: data.ok, tools: data.tools ?? [], error: data.error } }));
    } catch (err) {
      setServerStatuses((prev) => ({ ...prev, [server.id]: { loading: false, ok: false, tools: [], error: (err as Error).message } }));
    }
  };

  const probeAllEnabled = (servers: MCPServerConfig[]) => {
    servers.filter((s) => s.enabled && s.transport !== "stdio").forEach(probeServer);
  };

  // New MCP server form state
  const [newServer, setNewServer] = useState<Omit<MCPServerConfig, "id" | "enabled">>({
    name: "",
    transport: "stdio",
    command: "",
    args: [],
    url: "",
  });

  const fetchModels = async () => {
    setIsLoadingModels(true);
    try {
      const response = await fetch(`${apiUrl}/models`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!response.ok) throw new Error("Failed to fetch models");
      const data = await response.json();
      const modelNames = data.data.map((m: any) => m.id);
      setModels(modelNames);
      if (modelNames.length > 0 && !model) {
        setModel(modelNames[0]);
      }
      toast.success("Models updated");
    } catch (error) {
      console.error(error);
      toast.error("Could not fetch models. Check URL and API Key.");
    } finally {
      setIsLoadingModels(false);
    }
  };

  const fetchVoices = async () => {
    setIsLoadingVoices(true);
    try {
      // Assuming sidecar is at :8000 as per docs/03-voice-sidecar.md
      const response = await fetch("http://localhost:8000/voices");
      if (!response.ok) throw new Error("Failed to fetch voices");
      const data = await response.json();
      setAvailableVoices(data.voices || []);
    } catch (error) {
      console.error("Sidecar voices fetch failed:", error);
      // Fallback to default if fetch fails
      setAvailableVoices(["pt_BR-faber-medium"]);
    } finally {
      setIsLoadingVoices(false);
    }
  };

  useEffect(() => {
    if (open) {
      fetchVoices();
    }
  }, [open]);

  const handleSave = () => {
    saveSettings();
    setOpen(false);
    toast.success("Settings saved");
  };

  const toggleTool = (toolId: string) => {
    setEnabledTools(
      enabledTools.includes(toolId)
        ? enabledTools.filter((t) => t !== toolId)
        : [...enabledTools, toolId]
    );
  };

  const addMcpServer = () => {
    if (!newServer.name.trim()) { toast.error("Server name is required"); return; }
    if (newServer.transport === "stdio" && !newServer.command?.trim()) { toast.error("Command is required for stdio transport"); return; }
    if ((newServer.transport === "sse" || newServer.transport === "streamable-http") && !newServer.url?.trim()) { toast.error("URL is required for this transport"); return; }
    const server: MCPServerConfig = {
      id: nanoid(),
      name: newServer.name.trim(),
      transport: newServer.transport,
      enabled: true,
      ...(newServer.transport === "stdio"
        ? { command: newServer.command!.trim(), args: newServer.args ?? [] }
        : { url: newServer.url!.trim() }),
    };
    setMcpServers([...mcpServers, server]);
    setNewServer({ name: "", transport: "stdio", command: "", args: [], url: "" });
    toast.success("Server added");
    // Auto-probe network servers immediately after adding
    if (server.transport !== "stdio") {
      setTimeout(() => probeServer(server), 100);
    }
  };

  const removeMcpServer = (id: string) => {
    setMcpServers(mcpServers.filter((s) => s.id !== id));
  };

  const toggleMcpServer = (id: string) => {
    setMcpServers(mcpServers.map((s) => s.id === id ? { ...s, enabled: !s.enabled } : s));
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full border-hairline">
          <Settings className="w-5 h-5 text-muted" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[560px] bg-canvas border-hairline max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-title-md font-normal text-ink">Settings</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="api" className="mt-2" onValueChange={(tab) => { if (tab === "mcp") probeAllEnabled(mcpServers); }}>
          <TabsList className="grid w-full grid-cols-5 bg-surface-strong text-ink">
            <TabsTrigger value="api" className="data-[state=inactive]:text-body">API</TabsTrigger>
            <TabsTrigger value="agents" className="data-[state=inactive]:text-body">Agents</TabsTrigger>
            <TabsTrigger value="tools" className="data-[state=inactive]:text-body">Tools</TabsTrigger>
            <TabsTrigger value="mcp" className="data-[state=inactive]:text-body">MCP</TabsTrigger>
            <TabsTrigger value="behavior" className="data-[state=inactive]:text-body">Behavior</TabsTrigger>
          </TabsList>

          {/* API Tab */}
          <TabsContent value="api" className="space-y-4 pt-4">
            <div className="grid gap-2">
              <Label htmlFor="url" className="text-body-md font-medium">Server URL (LM Studio / OpenAI)</Label>
              <Input id="url" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} placeholder="http://localhost:1234/v1" className="border-hairline" />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="key" className="text-body-md font-medium">API Key</Label>
              <Input id="key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="lm-studio" className="border-hairline" />
            </div>
            <div className="grid gap-2">
              <Label className="text-body-md font-medium">Model</Label>
              <div className="flex gap-2">
                <Select value={model} onValueChange={setModel}>
                  <SelectTrigger className="flex-1 border-hairline">
                    <SelectValue placeholder="Select a model" />
                  </SelectTrigger>
                  <SelectContent>
                    {models.length > 0 ? models.map((m) => (
                      <SelectItem key={m} value={m}>{m}</SelectItem>
                    )) : (
                      <SelectItem value="none" disabled>No models found</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <Button variant="outline" size="icon" onClick={fetchModels} disabled={isLoadingModels} className="border-hairline">
                  {isLoadingModels ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between py-2 border-t border-hairline pt-4">
              <div className="flex flex-col space-y-1">
                <Label htmlFor="review-stt" className="text-body-md font-medium">Review Transcription</Label>
                <p className="text-caption text-body">Confirm or edit text before sending to AI</p>
              </div>
              <Switch id="review-stt" checked={reviewSTT} onCheckedChange={setReviewSTT} />
            </div>
          </TabsContent>

          {/* Agents Tab */}
          <TabsContent value="agents" className="space-y-4 pt-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-body-md font-medium">Manage Agents</Label>
                <Button variant="outline" size="sm" onClick={() => addAgent({
                  id: nanoid(),
                  name: "New Agent",
                  avatar: "🤖",
                  systemPrompt: "Você é um assistente...",
                  memoryPrompt: "Lembre fatos...",
                  allowedTools: "*",
                  voiceProfile: "pt_BR-faber-medium",
                  accentColor: "#e60023"
                })}>
                  <Plus className="w-4 h-4 mr-1" /> New
                </Button>
              </div>

              <div className="grid gap-3">
                {agents.map((agent) => (
                  <div key={agent.id} className={cn(
                    "p-3 rounded-2xl border transition-all cursor-pointer",
                    activeAgentId === agent.id ? "border-primary bg-primary/5 ring-1 ring-primary" : "border-hairline hover:bg-surface-card"
                  )} onClick={() => selectAgent(agent.id)}>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{agent.avatar}</span>
                        <div>
                          <p className="text-body-md font-semibold text-ink">{agent.name}</p>
                          <p className="text-caption text-body line-clamp-1">{agent.allowedTools === "*" ? "All Tools" : `${agent.allowedTools.length} Tools`}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted hover:text-ink" onClick={(e) => {
                          e.stopPropagation();
                          // Toggle edit mode or show details
                          toast.info("Edit modal for agents coming soon - using inline edit for now");
                        }}>
                          <Wrench className="w-4 h-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted hover:text-primary" onClick={(e) => {
                          e.stopPropagation();
                          deleteAgent(agent.id);
                        }}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              
              {activeAgent && (
                <div className="mt-6 space-y-4 border-t border-hairline pt-4 animate-in fade-in slide-in-from-top-2">
                  <div className="grid gap-2">
                    <Label className="text-body-md font-medium">Agent Name</Label>
                    <Input value={activeAgent.name} onChange={(e) => updateAgent({ ...activeAgent, name: e.target.value })} className="border-hairline" />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-body-md font-medium">System Prompt</Label>
                    <Textarea 
                      value={activeAgent.systemPrompt} 
                      onChange={(e) => updateAgent({ ...activeAgent, systemPrompt: e.target.value })} 
                      className="min-h-[100px] border-hairline text-caption" 
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-body-md font-medium">Memory Prompt</Label>
                    <Textarea 
                      value={activeAgent.memoryPrompt} 
                      onChange={(e) => updateAgent({ ...activeAgent, memoryPrompt: e.target.value })} 
                      className="min-h-[60px] border-hairline text-caption" 
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="grid gap-2">
                      <Label className="text-body-md font-medium">Accent Color</Label>
                      <div className="flex gap-2">
                        <Input type="color" value={activeAgent.accentColor} onChange={(e) => updateAgent({ ...activeAgent, accentColor: e.target.value })} className="h-10 w-12 p-1 border-hairline" />
                        <Input value={activeAgent.accentColor} onChange={(e) => updateAgent({ ...activeAgent, accentColor: e.target.value })} className="flex-1 border-hairline" />
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Label className="text-body-md font-medium">Tools</Label>
                      <Select value={activeAgent.allowedTools === "*" ? "*" : "custom"} onValueChange={(val) => updateAgent({ ...activeAgent, allowedTools: val === "*" ? "*" : [] })}>
                        <SelectTrigger className="border-hairline">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="*">All Tools (*)</SelectItem>
                          <SelectItem value="custom">Restricted List</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-body-md font-medium">Voice Model</Label>
                    <div className="flex gap-2">
                    <Select 
                      value={activeAgent.voiceProfile} 
                      onValueChange={(val) => updateAgent({ ...activeAgent, voiceProfile: val })}
                    >
                      <SelectTrigger className="flex-1 border-hairline capitalize">
                        <SelectValue placeholder="Select a voice" />
                      </SelectTrigger>
                      <SelectContent>
                        {availableVoices.map((v) => (
                          <SelectItem key={v} value={v} className="capitalize">
                            {v.replace(/-/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button variant="outline" size="icon" onClick={fetchVoices} disabled={isLoadingVoices} className="border-hairline">
                      {isLoadingVoices ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    </Button>
                    </div>
                  </div>

                  <div className="grid gap-2">
                    <Label className="text-body-md font-medium">Current Memory</Label>
                    <div className="bg-surface-soft border border-hairline rounded-xl p-3 max-h-[150px] overflow-y-auto">
                      {Object.keys(memory).length > 0 ? (
                        <div className="grid gap-2">
                          {Object.entries(memory).map(([k, v]) => (
                            <div key={k} className="flex justify-between items-start gap-2 text-caption">
                              <span className="font-bold text-ink shrink-0">{k}:</span>
                              <span className="text-body flex-1 text-right">{String(v)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-caption text-mute italic">No memory stored yet.</p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </TabsContent>

          {/* Tools Tab */}
          <TabsContent value="tools" className="space-y-4 pt-4">
            <p className="text-caption text-body">Enable or disable built-in tools available to the AI.</p>
            {BUILTIN_TOOLS.map((tool) => (
              <div key={tool.id} className="flex items-center gap-3 p-3 rounded-lg border border-hairline">
                <Checkbox
                  id={tool.id}
                  checked={enabledTools.includes(tool.id)}
                  onCheckedChange={() => toggleTool(tool.id)}
                />
                <div className="flex-1">
                  <Label htmlFor={tool.id} className="text-body-md font-medium cursor-pointer">{tool.label}</Label>
                  <p className="text-caption text-body">{tool.description}</p>
                </div>
              </div>
            ))}
            {mcpServers.filter((s) => s.enabled).length > 0 && (
              <div className="pt-2 border-t border-hairline">
                <p className="text-caption text-body mb-2">MCP-sourced tools (from connected servers):</p>
                {mcpServers.filter((s) => s.enabled).map((s) => {
                  const status = serverStatuses[s.id];
                  return (
                    <div key={s.id} className="flex flex-col gap-1 py-1.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{s.transport}</Badge>
                        <span className="text-body-md text-body font-medium">{s.name}</span>
                      </div>
                      {status?.ok && status.tools.length > 0 ? (
                        <div className="ml-2 flex flex-col gap-0.5">
                          {status.tools.map((t) => (
                            <div key={t.name} className="flex items-start gap-1.5">
                              <Wrench className="w-3 h-3 text-muted mt-0.5 shrink-0" />
                              <span className="text-caption text-body">{t.name}</span>
                              {t.description && <span className="text-caption text-muted">— {t.description}</span>}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-caption text-muted ml-2">
                          {s.transport === "stdio" ? "Tools resolved at runtime" : "Open MCP tab to probe tools"}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* MCP Connections Tab */}
          <TabsContent value="mcp" className="space-y-4 pt-4">
            {mcpServers.length === 0 && (
              <p className="text-caption text-body text-center py-4">No MCP servers configured.</p>
            )}
            {mcpServers.map((server) => {
              const status = serverStatuses[server.id];
              return (
              <div key={server.id} className="rounded-lg border border-hairline overflow-hidden">
                <div className="flex items-center gap-3 p-3">
                  <Switch checked={server.enabled} onCheckedChange={() => toggleMcpServer(server.id)} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-body-md font-medium truncate">{server.name}</span>
                      <Badge variant="outline" className="text-xs shrink-0">{server.transport}</Badge>
                      {/* Connection status badge */}
                      {server.transport !== "stdio" && (
                        status?.loading ? (
                          <span className="inline-flex items-center gap-1 text-caption text-muted">
                            <Loader2 className="w-3 h-3 animate-spin" /> Testing…
                          </span>
                        ) : status?.ok === true ? (
                          <span className="inline-flex items-center gap-1 text-caption text-success">
                            <CheckCircle2 className="w-3 h-3" /> Connected · {status.tools.length} tool{status.tools.length !== 1 ? "s" : ""}
                          </span>
                        ) : status?.ok === false ? (
                          <span className="inline-flex items-center gap-1 text-caption text-destructive" title={status.error}>
                            <XCircle className="w-3 h-3" /> Error
                          </span>
                        ) : null
                      )}
                    </div>
                    <p className="text-caption text-body truncate">
                      {server.transport === "stdio" ? server.command : server.url}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {server.transport !== "stdio" && (
                      <Button variant="ghost" size="icon" onClick={() => probeServer(server)} disabled={status?.loading} title="Test connection" className="w-7 h-7">
                        <RefreshCw className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" onClick={() => removeMcpServer(server.id)} className="w-7 h-7 text-muted hover:text-destructive">
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
                {/* Tool list when connected */}
                {status?.ok && status.tools.length > 0 && (
                  <div className="border-t border-hairline bg-surface-soft px-3 py-2 flex flex-wrap gap-1.5">
                    {status.tools.map((t) => (
                      <span key={t.name} title={t.description} className="inline-flex items-center gap-1 bg-canvas border border-hairline rounded px-2 py-0.5 text-caption text-body">
                        <Wrench className="w-2.5 h-2.5 text-muted" />
                        {t.name}
                      </span>
                    ))}
                  </div>
                )}
                {status?.ok === false && status.error && (
                  <div className="border-t border-hairline bg-destructive/5 px-3 py-2">
                    <p className="text-caption text-destructive break-all">{status.error}</p>
                  </div>
                )}
              </div>
              );
            })}

            <div className="border-t border-hairline pt-4 space-y-3">
              <p className="text-body-md font-medium">Add Server</p>
              <div className="grid gap-2">
                <Label className="text-caption">Name</Label>
                <Input value={newServer.name} onChange={(e) => setNewServer((p) => ({ ...p, name: e.target.value }))} placeholder="My MCP Server" className="border-hairline" />
              </div>
              <div className="grid gap-2">
                <Label className="text-caption">Transport</Label>
                <Select value={newServer.transport} onValueChange={(v) => setNewServer((p) => ({ ...p, transport: v as MCPServerConfig["transport"] }))}>
                  <SelectTrigger className="border-hairline">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="stdio">stdio</SelectItem>
                    <SelectItem value="sse">sse</SelectItem>
                    <SelectItem value="streamable-http">streamable-http</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {newServer.transport === "stdio" ? (
                <>
                  <div className="grid gap-2">
                    <Label className="text-caption">Command</Label>
                    <Input value={newServer.command ?? ""} onChange={(e) => setNewServer((p) => ({ ...p, command: e.target.value }))} placeholder="npx my-mcp-server" className="border-hairline" />
                  </div>
                  <div className="grid gap-2">
                    <Label className="text-caption">Args (space-separated)</Label>
                    <Input value={(newServer.args ?? []).join(" ")} onChange={(e) => setNewServer((p) => ({ ...p, args: e.target.value.split(" ").filter(Boolean) }))} placeholder="--flag value" className="border-hairline" />
                  </div>
                </>
              ) : (
                <div className="grid gap-2">
                  <Label className="text-caption">URL</Label>
                  <Input value={newServer.url ?? ""} onChange={(e) => setNewServer((p) => ({ ...p, url: e.target.value }))} placeholder="http://localhost:3001/mcp" className="border-hairline" />
                </div>
              )}
              <Button onClick={addMcpServer} variant="outline" size="sm" className="w-full border-hairline">
                <Plus className="w-4 h-4 mr-2" /> Add Server
              </Button>
            </div>
          </TabsContent>

          {/* Behavior Tab */}
          <TabsContent value="behavior" className="space-y-6 pt-4">
            <div className="space-y-3">
              <Label className="text-body-md font-medium">Layout Style</Label>
              <Select value={displayMode} onValueChange={(v) => setDisplayMode(v as "masonry" | "bubbles")}>
                <SelectTrigger className="border-hairline">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="masonry">Discovery Canvas (Masonry)</SelectItem>
                  <SelectItem value="bubbles">Chat Bubbles (Conversational)</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-caption text-body">
                Choose between the Pinterest-style Discovery Canvas or a classic chat bubble view.
              </p>
            </div>

            <div className="flex items-center justify-between py-2 border-t border-hairline pt-4">
              <div className="flex flex-col space-y-1">
                <Label htmlFor="show-chat" className="text-body-md font-medium">Show Chat History</Label>
                <p className="text-caption text-body">Keep previous turns visible on the screen</p>
              </div>
              <Switch id="show-chat" checked={showChatHistory} onCheckedChange={setShowChatHistory} />
            </div>

            <div className="space-y-3 pt-4 border-t border-hairline">
              <div className="flex justify-between items-center">
                <Label className="text-body-md font-medium">Max Tool Iterations</Label>
                <span className="text-body-md text-ink font-medium">{maxLoop}</span>
              </div>
              <Slider
                min={1}
                max={50}
                step={1}
                value={[maxLoop]}
                onValueChange={([v]) => setMaxLoop(v)}
              />
              <p className="text-caption text-body">
                Maximum number of LLM → tool call loops before the pipeline stops.
              </p>
            </div>

            <div className="flex items-center justify-between py-2 border-t border-hairline pt-6">
              <div className="flex flex-col space-y-1">
                <Label htmlFor="show-stats" className="text-body-md font-medium">Show Performance Stats</Label>
                <p className="text-caption text-body">Display latency metrics for the last turn</p>
              </div>
              <Switch id="show-stats" checked={showStats} onCheckedChange={setShowStats} />
            </div>

            <div className="flex items-center justify-between py-2 border-t border-hairline pt-6">
              <div className="flex flex-col space-y-1">
                <Label htmlFor="tts-enabled" className="text-body-md font-medium">Voice Output</Label>
                <p className="text-caption text-body">Play AI responses as audio</p>
              </div>
              <Switch id="tts-enabled" checked={ttsEnabled} onCheckedChange={setTtsEnabled} />
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end pt-4 border-t border-hairline mt-4">
          <Button onClick={handleSave} className="bg-primary text-on-primary rounded-lg px-8">
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
