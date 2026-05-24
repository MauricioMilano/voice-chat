"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { Message, StreamEvent, MCPServerConfig } from "@/lib/message-types";

const HISTORY_KEY = "voice_history";
const MAX_HISTORY = 100;

function loadHistory(): Message[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Message[];
  } catch {
    return [];
  }
}

function saveHistory(messages: Message[]) {
  // Preserve system messages; trim oldest non-system if over cap
  const nonSystem = messages.filter((m) => m.role !== "system");
  const trimmed = nonSystem.slice(-MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed));
  } catch {}
}

export interface ToolCallEntry {
  id: string;
  name: string;
  args: unknown;
  mcpServer?: string;
  result?: string;
  durationMs?: number;
  isError?: boolean;
}

export function useSpeech(options?: { onStop?: (blob: Blob) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [history, setHistory] = useState<Message[]>([]);
  const [toolCalls, setToolCalls] = useState<ToolCallEntry[]>([]);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);

  useEffect(() => {
    const saved = loadHistory();
    if (saved.length > 0) {
      setHistory(saved);
      const displayMsgs = saved
        .filter((m) => m.role === "user" || (m.role === "assistant" && (m as any).content))
        .map((m) => ({ role: m.role, content: (m as any).content as string }));
      setMessages(displayMsgs);
    }
  }, []);

  const clearHistory = useCallback(() => {
    localStorage.removeItem(HISTORY_KEY);
    setHistory([]);
    setMessages([]);
    setToolCalls([]);
  }, []);

  const stopPlayback = useCallback(() => {
    if (currentAudioSourceRef.current) {
      try { currentAudioSourceRef.current.stop(); } catch {}
      currentAudioSourceRef.current = null;
    }
    audioQueueRef.current = [];
    isPlayingRef.current = false;
  }, []);

  const processAudioQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    isPlayingRef.current = true;
    const base64Audio = audioQueueRef.current.shift()!;
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    try {
      const binaryString = window.atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
      const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer);
      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      source.onended = () => { isPlayingRef.current = false; processAudioQueue(); };
      source.start(0);
      currentAudioSourceRef.current = source;
    } catch {
      isPlayingRef.current = false;
      processAudioQueue();
    }
  }, []);

  const playAudio = useCallback(async (base64Audio: string) => {
    audioQueueRef.current.push(base64Audio);
    processAudioQueue();
  }, [processAudioQueue]);

  const startRecording = useCallback(async () => {
    stopPlayback();
    audioChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data);
      };
      mediaRecorder.onstop = async () => {
        if (audioChunksRef.current.length === 0) return;
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size < 1000) return;
        if (options?.onStop) {
          options.onStop(audioBlob);
        } else {
          await sendAudioToBackend(audioBlob);
        }
      };
      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Failed to start recording", err);
    }
  }, [stopPlayback, options]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
  }, [isRecording]);

  async function consumeStream(
    response: Response,
    userMessage: string,
    currentHistory: Message[]
  ) {
    if (!response.body) throw new Error("No response body");
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let assistantContent = "";
    const turnToolCalls: ToolCallEntry[] = [];
    const newMessages: Message[] = [];

    setMessages((prev) => [...prev, { role: "assistant", content: "" }]);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const event = JSON.parse(line) as StreamEvent;

          if (event.type === "text") {
            assistantContent += (assistantContent ? " " : "") + event.text;
            setMessages((prev) => {
              const next = [...prev];
              next[next.length - 1] = { role: "assistant", content: assistantContent };
              return next;
            });
            if (event.audio) await playAudio(event.audio);
          } else if (event.type === "tool_call") {
            const entry: ToolCallEntry = {
              id: event.id, name: event.name, args: event.args,
              ...(event.mcpServer ? { mcpServer: event.mcpServer } : {}),
            };
            turnToolCalls.push(entry);
            setToolCalls((prev) => [...prev, entry]);
          } else if (event.type === "tool_result") {
            setToolCalls((prev) =>
              prev.map((tc) =>
                tc.id === event.id
                  ? { ...tc, result: event.result, durationMs: event.durationMs, isError: event.isError }
                  : tc
              )
            );
            const idx = turnToolCalls.findIndex((tc) => tc.id === event.id);
            if (idx !== -1) {
              turnToolCalls[idx] = { ...turnToolCalls[idx], result: event.result, durationMs: event.durationMs, isError: event.isError };
            }
          } else if (event.type === "final") {
            const userMsg: Message = { role: "user", content: userMessage };
            if (turnToolCalls.length > 0) {
              newMessages.push(userMsg);
              newMessages.push({
                role: "assistant",
                content: null,
                tool_calls: turnToolCalls.map((tc) => ({
                  id: tc.id,
                  type: "function",
                  function: { name: tc.name, arguments: JSON.stringify(tc.args) },
                })),
              });
              for (const tc of turnToolCalls) {
                if (tc.result !== undefined) {
                  newMessages.push({ role: "tool", tool_call_id: tc.id, name: tc.name, content: tc.result });
                }
              }
              newMessages.push({ role: "assistant", content: assistantContent });
            } else {
              newMessages.push(userMsg);
              newMessages.push({ role: "assistant", content: assistantContent });
            }
            const updated = [...currentHistory, ...newMessages];
            setHistory(updated);
            saveHistory(updated);
          }
        } catch {}
      }
    }
  }

  function getRequestSettings(): { mcpServers: MCPServerConfig[]; maxLoop: number; enabledTools: string[] } {
    try {
      const savedSettings = localStorage.getItem("voice-ai-settings");
      const savedMcp = localStorage.getItem("mcp_servers");
      const s = savedSettings ? JSON.parse(savedSettings) : {};
      const mcp: MCPServerConfig[] = savedMcp ? JSON.parse(savedMcp) : [];
      return {
        mcpServers: mcp.filter((m) => m.enabled),
        maxLoop: typeof s.maxLoop === "number" ? s.maxLoop : 20,
        enabledTools: Array.isArray(s.enabledTools) ? s.enabledTools : ["time_date", "calculator", "web_search"],
      };
    } catch {
      return { mcpServers: [], maxLoop: 20, enabledTools: ["time_date", "calculator", "web_search"] };
    }
  }

  const sendAudioToBackend = async (audioBlob: Blob) => {
    setIsProcessing(true);
    let userText = "";
    try {
      const sttForm = new FormData();
      sttForm.append("audio", audioBlob);
      const sttRes = await fetch("/api/chat?only_stt=true", { method: "POST", body: sttForm });
      const sttData = await sttRes.json();
      userText = sttData.userText || "";
    } catch {
      setIsProcessing(false);
      return;
    }
    if (!userText) { setIsProcessing(false); return; }

    setMessages((prev) => [...prev, { role: "user", content: userText }]);
    const settings = getRequestSettings();
    const currentHistory = history;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: userText,
          history: currentHistory,
          mcpServers: settings.mcpServers,
          maxLoop: settings.maxLoop,
          enabledTools: settings.enabledTools,
        }),
      });
      await consumeStream(response, userText, currentHistory);
    } catch (err) {
      console.error("Failed to process speech stream", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob): Promise<string> => {
    setIsProcessing(true);
    const formData = new FormData();
    formData.append("audio", audioBlob);
    try {
      const response = await fetch("/api/chat?only_stt=true", { method: "POST", body: formData });
      const data = await response.json();
      return data.userText || "";
    } catch {
      return "";
    } finally {
      setIsProcessing(false);
    }
  };

  const sendTextToBackend = async (text: string) => {
    setIsProcessing(true);
    const settings = getRequestSettings();
    const currentHistory = history;
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          history: currentHistory,
          mcpServers: settings.mcpServers,
          maxLoop: settings.maxLoop,
          enabledTools: settings.enabledTools,
        }),
      });
      await consumeStream(response, text, currentHistory);
    } catch (err) {
      console.error("Failed to process text stream", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    isRecording,
    isProcessing,
    messages,
    setMessages,
    history,
    toolCalls,
    clearHistory,
    startRecording,
    stopRecording,
    stopPlayback,
    transcribeAudio,
    sendTextToBackend,
    sendAudioToBackend,
  };
}

