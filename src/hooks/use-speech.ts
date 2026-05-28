"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { Message, StreamEvent, MCPServerConfig, TimelineItem, AgentProfile } from "@/lib/message-types";

const HISTORY_KEY = "voice_history";
const TIMELINE_KEY = "voice_timeline";
const MAX_HISTORY = 100;

export interface ToolCallEntry {
  id: string;
  name: string;
  args: any;
  mcpServer?: string;
  result?: string;
  durationMs?: number;
  isError?: boolean;
}

export interface TurnStats {
  sttDurationMs?: number;
  ttfwMs?: number;
  aiTotalMs?: number;
  voiceDurationMs?: number;
}

export interface SpeechOptions {
  onStop?: (blob: Blob) => void;
  onMemoryUpdate?: (key: string, value: any) => void;
  agent?: AgentProfile;
  memory?: Record<string, any>;
}

export function useSpeech(options?: SpeechOptions) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  // Helper functions for storage
  function loadHistory(): Message[] {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as Message[];
    } catch { return []; }
  }

  function saveHistory(messages: Message[]) {
    const nonSystem = messages.filter((m) => m.role !== "system");
    const trimmed = nonSystem.slice(-MAX_HISTORY);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(trimmed)); } catch {}
  }

  function loadTimeline(): TimelineItem[] {
    try {
      const raw = localStorage.getItem(TIMELINE_KEY);
      if (!raw) return [];
      return JSON.parse(raw) as TimelineItem[];
    } catch { return []; }
  }

  function saveTimeline(items: TimelineItem[]) {
    try { localStorage.setItem(TIMELINE_KEY, JSON.stringify(items)); } catch {}
  }

  const [timeline, setTimeline] = useState<TimelineItem[]>([]);
  const [history, setHistory] = useState<Message[]>([]);
  const [stats, setStats] = useState<TurnStats | null>(null);

  // Ref so consumeStream can read the latest timeline synchronously for saving
  const timelineRef = useRef<TimelineItem[]>([]);
  const turnStartTimeRef = useRef<number>(0);
  const aiStartTimeRef = useRef<number>(0);
  const cumulativeVoiceDurationRef = useRef<number>(0);
  const hasReceivedFirstWordRef = useRef<boolean>(false);

  const updateTimeline = useCallback((updater: (prev: TimelineItem[]) => TimelineItem[]) => {
    setTimeline((prev) => {
      const next = updater(prev);
      timelineRef.current = next;
      return next;
    });
  }, []);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioQueueRef = useRef<Array<{ audio: string; timings?: any[] }>>([]);
  const isPlayingRef = useRef(false);
  const [playingWord, setPlayingWord] = useState<string | null>(null);

  useEffect(() => {
    const savedHistory = loadHistory();
    const savedTimeline = loadTimeline();
    if (savedHistory.length > 0) setHistory(savedHistory);
    if (savedTimeline.length > 0) {
      timelineRef.current = savedTimeline;
      setTimeline(savedTimeline);
    }
  }, []);

  const clearHistory = useCallback(() => {
    localStorage.removeItem(HISTORY_KEY);
    localStorage.removeItem(TIMELINE_KEY);
    setHistory([]);
    timelineRef.current = [];
    setTimeline([]);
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
    const { audio: base64Audio, timings } = audioQueueRef.current.shift()!;
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    try {
      const binaryString = window.atob(base64Audio);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
      const audioBuffer = await audioContextRef.current.decodeAudioData(bytes.buffer);
      
      // Accumulate voice duration
      cumulativeVoiceDurationRef.current += audioBuffer.duration;
      setStats((prev) => ({ ...prev, voiceDurationMs: (cumulativeVoiceDurationRef.current * 1000) }));

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      // Timing logic for highlighting
      if (timings && timings.length > 0) {
        let lastWord: string | null = null;
        const startTime = audioContextRef.current.currentTime;
        
        const updateHighlight = () => {
          if (!isPlayingRef.current) return;
          const elapsed = audioContextRef.current!.currentTime - startTime;
          const currentTiming = timings.find(t => elapsed >= t.start && elapsed <= t.end);
          
          if (currentTiming && currentTiming.word !== lastWord) {
            setPlayingWord(currentTiming.word);
            lastWord = currentTiming.word;
          } else if (!currentTiming && lastWord !== null) {
              setPlayingWord(null);
              lastWord = null;
          }
          
          if (elapsed < audioBuffer.duration) {
            requestAnimationFrame(updateHighlight);
          }
        };
        requestAnimationFrame(updateHighlight);
      }

      source.onended = () => { 
        isPlayingRef.current = false; 
        setPlayingWord(null);
        processAudioQueue(); 
      };
      source.start(0);
      currentAudioSourceRef.current = source;
    } catch {
      isPlayingRef.current = false;
      setPlayingWord(null);
      processAudioQueue();
    }
  }, []);

  const playAudio = useCallback(async (base64Audio: string, timings?: any[]) => {
    audioQueueRef.current.push({ audio: base64Audio, timings });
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

    // Push user message to the unified timeline
    updateTimeline((prev) => [...prev, { kind: "user", content: userMessage }]);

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
            updateTimeline((prev) => {
              const last = prev[prev.length - 1];
              if (last?.kind === "assistant") {
                const next = [...prev];
                next[next.length - 1] = { kind: "assistant", content: assistantContent };
                return next;
              }
              return [...prev, { kind: "assistant", content: assistantContent }];
            });
            if (event.audio) {
              if (!hasReceivedFirstWordRef.current) {
                hasReceivedFirstWordRef.current = true;
                const now = performance.now();
                setStats((prev) => ({ ...prev, ttfwMs: now - turnStartTimeRef.current }));
              }
              await playAudio(event.audio, event.timings);
            }
          } else if (event.type === "tool_call") {
            const entry: ToolCallEntry = {
              id: event.id, name: event.name, args: event.args,
              ...(event.mcpServer ? { mcpServer: event.mcpServer } : {}),
            };
            turnToolCalls.push(entry);
            updateTimeline((prev) => [
              ...prev,
              { kind: "tool", id: event.id, name: event.name, args: event.args, ...(event.mcpServer ? { mcpServer: event.mcpServer } : {}) },
            ]);
          } else if (event.type === "memory_write") {
            if (options?.onMemoryUpdate) {
              options.onMemoryUpdate(event.key, event.value);
            }
          } else if (event.type === "tool_result") {
            updateTimeline((prev) =>
              prev.map((item) =>
                item.kind === "tool" && item.id === event.id
                  ? { ...item, result: event.result, durationMs: event.durationMs, isError: event.isError }
                  : item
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
            saveTimeline(timelineRef.current);

            const aiEnd = performance.now();
            setStats((prev) => ({ ...prev, aiTotalMs: aiEnd - aiStartTimeRef.current }));
          }
        } catch {}
      }
    }
  }

  function getRequestSettings(): { mcpServers: MCPServerConfig[]; maxLoop: number; enabledTools: string[]; ttsEnabled: boolean } {
    try {
      const savedSettings = localStorage.getItem("voice-ai-settings");
      const savedMcp = localStorage.getItem("mcp_servers");
      const s = savedSettings ? JSON.parse(savedSettings) : {};
      const mcp: MCPServerConfig[] = savedMcp ? JSON.parse(savedMcp) : [];
      return {
        mcpServers: mcp.filter((m) => m.enabled),
        maxLoop: typeof s.maxLoop === "number" ? s.maxLoop : 20,
        enabledTools: Array.isArray(s.enabledTools) ? s.enabledTools : ["time_date", "calculator", "web_search"],
        ttsEnabled: s.ttsEnabled !== undefined ? s.ttsEnabled : true,
      };
    } catch {
      return { mcpServers: [], maxLoop: 20, enabledTools: ["time_date", "calculator", "web_search"], ttsEnabled: true };
    }
  }

  const sendAudioToBackend = async (audioBlob: Blob) => {
    setIsProcessing(true);
    setStats(null);
    turnStartTimeRef.current = performance.now();
    hasReceivedFirstWordRef.current = false;
    cumulativeVoiceDurationRef.current = 0;

    let userText = "";
    try {
      const sttForm = new FormData();
      sttForm.append("audio", audioBlob);
      const sttRes = await fetch("/api/chat?only_stt=true", { method: "POST", body: sttForm });
      const sttData = await sttRes.json();
      userText = sttData.userText || "";
      
      const sttEnd = performance.now();
      setStats((prev) => ({ ...prev, sttDurationMs: sttEnd - turnStartTimeRef.current }));
    } catch {
      setIsProcessing(false);
      return;
    }
    if (!userText) { setIsProcessing(false); return; }

    const settings = getRequestSettings();
    const currentHistory = history;

    aiStartTimeRef.current = performance.now();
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
          ttsEnabled: settings.ttsEnabled,
          agent: options?.agent,
          memory: options?.memory,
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
          ttsEnabled: settings.ttsEnabled,
          agent: options?.agent,
          memory: options?.memory,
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
    timeline,
    history,
    clearHistory,
    startRecording,
    stopRecording,
    stopPlayback,
    transcribeAudio,
    sendTextToBackend,
    sendAudioToBackend,
    stats,
    playingWord,
  };
}

