"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import type { MCPServerConfig } from "@/lib/message-types";

const ALL_BUILTIN_TOOLS = ["time_date", "calculator", "web_search"];

interface SettingsContextType {
  apiUrl: string;
  apiKey: string;
  model: string;
  reviewSTT: boolean;
  showChatHistory: boolean;
  displayMode: "masonry" | "bubbles";
  showStats: boolean;
  ttsEnabled: boolean;
  maxLoop: number;
  enabledTools: string[];
  mcpServers: MCPServerConfig[];
  setApiUrl: (url: string) => void;
  setApiKey: (key: string) => void;
  setModel: (model: string) => void;
  setReviewSTT: (review: boolean) => void;
  setShowChatHistory: (show: boolean) => void;
  setDisplayMode: (mode: "masonry" | "bubbles") => void;
  setShowStats: (show: boolean) => void;
  setTtsEnabled: (enabled: boolean) => void;
  setMaxLoop: (n: number) => void;
  setEnabledTools: (tools: string[]) => void;
  setMcpServers: (servers: MCPServerConfig[]) => void;
  saveSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [apiUrl, setApiUrl] = useState("http://localhost:1234/v1");
  const [apiKey, setApiKey] = useState("lm-studio");
  const [model, setModel] = useState("");
  const [reviewSTT, setReviewSTT] = useState(false);
  const [showChatHistory, setShowChatHistory] = useState(true);
  const [displayMode, setDisplayMode] = useState<"masonry" | "bubbles">("masonry");
  const [showStats, setShowStats] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [maxLoop, setMaxLoop] = useState(20);
  const [enabledTools, setEnabledTools] = useState<string[]>(ALL_BUILTIN_TOOLS);
  const [mcpServers, setMcpServers] = useState<MCPServerConfig[]>([]);

  useEffect(() => {
    const saved = localStorage.getItem("voice-ai-settings");
    if (saved) {
      const parsed = JSON.parse(saved);
      setApiUrl(parsed.apiUrl || "http://localhost:1234/v1");
      setApiKey(parsed.apiKey || "lm-studio");
      setModel(parsed.model || "");
      setReviewSTT(parsed.reviewSTT || false);
      setShowChatHistory(parsed.showChatHistory !== undefined ? parsed.showChatHistory : true);
      setDisplayMode(parsed.displayMode || "masonry");
      setShowStats(parsed.showStats || false);
      setTtsEnabled(parsed.ttsEnabled !== undefined ? parsed.ttsEnabled : true);
      setMaxLoop(typeof parsed.maxLoop === "number" ? parsed.maxLoop : 20);
      setEnabledTools(Array.isArray(parsed.enabledTools) ? parsed.enabledTools : ALL_BUILTIN_TOOLS);
    }
    const savedMcp = localStorage.getItem("mcp_servers");
    if (savedMcp) {
      try {
        setMcpServers(JSON.parse(savedMcp));
      } catch {}
    }
  }, []);

  const saveSettings = () => {
    localStorage.setItem(
      "voice-ai-settings",
      JSON.stringify({ apiUrl, apiKey, model, reviewSTT, showChatHistory, displayMode, showStats, ttsEnabled, maxLoop, enabledTools })
    );
    localStorage.setItem("mcp_servers", JSON.stringify(mcpServers));
    document.cookie = `api_url=${apiUrl}; path=/`;
    document.cookie = `api_key=${apiKey}; path=/`;
    document.cookie = `api_model=${model}; path=/`;
    document.cookie = `review_stt=${reviewSTT}; path=/`;
    document.cookie = `show_chat_history=${showChatHistory}; path=/`;
    document.cookie = `display_mode=${displayMode}; path=/`;
    document.cookie = `show_performance_stats=${showStats}; path=/`;
    document.cookie = `tts_enabled=${ttsEnabled}; path=/`;
  };

  return (
    <SettingsContext.Provider
      value={{
        apiUrl, apiKey, model, reviewSTT, showChatHistory, displayMode, showStats, ttsEnabled, maxLoop, enabledTools, mcpServers,
        setApiUrl, setApiKey, setModel, setReviewSTT, setShowChatHistory, setDisplayMode, setShowStats, setTtsEnabled,
        setMaxLoop, setEnabledTools, setMcpServers,
        saveSettings,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
