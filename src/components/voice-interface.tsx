"use client";

import { useSpeech } from "@/hooks/use-speech";
import { useSettings } from "@/hooks/use-settings";
import { useAgents } from "@/hooks/use-agents";
import { Button } from "@/components/ui/button";
import { Mic, Loader2, StopCircle, Send, X, Trash2, UserCircle2, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEffect, useRef, useState } from "react";
import anime from "animejs";
import { SettingsModal } from "./settings-modal";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { ToolCallRow } from "./tool-call-row";
import ReactMarkdown from "react-markdown";
import type { TimelineItem, AgentProfile } from "@/lib/message-types";
import { type TurnStats } from "@/hooks/use-speech";

function PerformanceStats({ stats }: { stats: TurnStats }) {
  const fmt = (ms?: number) => (ms !== undefined ? `${Math.round(ms)}ms` : "—");
  const fmtSec = (ms?: number) => (ms !== undefined ? `${(ms / 1000).toFixed(1)}s` : "—");

  return (
    <div className="mt-4 p-3 bg-surface-soft border border-hairline rounded-lg animate-in fade-in slide-in-from-bottom-1">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-1.5 h-1.5 rounded-full bg-primary" />
        <span className="text-caption font-semibold uppercase tracking-wider text-muted">Last Turn Metrics</span>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="flex flex-col">
          <span className="text-[10px] text-muted uppercase font-medium">TTFW</span>
          <span className="text-body-md font-mono text-ink">{fmt(stats.ttfwMs)}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] text-muted uppercase font-medium">STT</span>
          <span className="text-body-md font-mono text-ink">{fmt(stats.sttDurationMs)}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] text-muted uppercase font-medium">AI Total</span>
          <span className="text-body-md font-mono text-ink">{fmtSec(stats.aiTotalMs)}</span>
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] text-muted uppercase font-medium">Voice</span>
          <span className="text-body-md font-mono text-ink">{fmtSec(stats.voiceDurationMs)}</span>
        </div>
      </div>
    </div>
  );
}

import { WordHighlighter } from "./word-highlighter";

export function VoiceInterface() {
  const { reviewSTT, showChatHistory, displayMode, showStats } = useSettings();
  const { agents, activeAgent, activeAgentId, selectAgent, memory, updateMemory } = useAgents();
  const [reviewText, setReviewText] = useState<string | null>(null);

  const {
    isRecording,
    isProcessing,
    timeline,
    clearHistory,
    startRecording,
    stopRecording,
    stopPlayback,
    transcribeAudio,
    sendAudioToBackend,
    sendTextToBackend,
    stats,
    playingWord,
  } = useSpeech({
    agent: activeAgent,
    memory: memory,
    onMemoryUpdate: (key, value) => {
      updateMemory(key, value);
    },
    onStop: async (blob) => {
      if (reviewSTT) {
        const text = await transcribeAudio(blob);
        setReviewText(text);
      } else {
        await sendAudioToBackend(blob);
      }
    },
  });

  // Dynamic CSS variables for the accent color
  useEffect(() => {
    if (activeAgent?.accentColor) {
      document.documentElement.style.setProperty('--primary', activeAgent.accentColor);
    }
  }, [activeAgent?.accentColor]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      const scrollContainer = scrollRef.current.querySelector("[data-radix-scroll-area-viewport]");
      if (scrollContainer) {
        scrollContainer.scrollTo({ top: scrollContainer.scrollHeight, behavior: "smooth" });
      }
    }
  }, [timeline, isProcessing, reviewText]);

  const handleConfirmReview = async () => {
    if (!reviewText) return;
    const textToSend = reviewText;
    setReviewText(null);
    await sendTextToBackend(textToSend);
  };

  const handleMicClick = () => {
    if (isRecording) stopRecording();
    else startRecording();
  };

  const handleCancelReview = () => setReviewText(null);

  const ringsRef = useRef<HTMLDivElement>(null);
  const orbitDotRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  const animeInstanceRef = useRef<anime.AnimeInstance | null>(null);

  useEffect(() => {
    if (animeInstanceRef.current) {
      animeInstanceRef.current.pause();
    }
    anime.remove([
      ringsRef.current,
      ringsRef.current?.querySelectorAll("[data-ring]"),
      orbitDotRef.current,
      dotsRef.current?.querySelectorAll('div'),
    ]);

    if (isRecording) {
      if (ringsRef.current) {
        ringsRef.current.style.opacity = "1";
        ringsRef.current.style.transform = "scale(1) rotate(0deg)";
      }
      if (dotsRef.current) dotsRef.current.style.opacity = "0";

      const ringElements = ringsRef.current?.querySelectorAll("[data-ring]");

      animeInstanceRef.current = anime.timeline({
        loop: true,
        easing: 'easeInOutSine'
      })
      .add({
        targets: ringsRef.current,
        keyframes: [
          { scale: 1.02, rotate: -4, duration: 1200 },
          { scale: 1.06, rotate: 4, duration: 1200 },
          { scale: 1.03, rotate: -2, duration: 1200 },
        ],
      }, 0)
      .add({
        targets: ringElements,
        scale: [0.82, 1.14],
        opacity: [0.12, 0.5],
        borderWidth: [1.5, 1],
        duration: 1600,
        delay: anime.stagger(180),
        direction: 'alternate',
      }, 0)
      .add({
        targets: orbitDotRef.current,
        rotate: '1turn',
        duration: 2200,
        easing: 'linear',
      }, 0)
      .add({
        targets: orbitDotRef.current,
        scale: [0.8, 1.15],
        opacity: [0.35, 0.95],
        duration: 1100,
        direction: 'alternate',
      });
    } else if (isProcessing) {
      if (ringsRef.current) {
        ringsRef.current.style.opacity = "0";
        ringsRef.current.style.transform = "scale(1) rotate(0deg)";
      }
      if (dotsRef.current) dotsRef.current.style.opacity = "1";

      const dots = dotsRef.current?.querySelectorAll('div');
      if (dots) {
        animeInstanceRef.current = anime({
          targets: dots,
          translateY: [0, -6],
          opacity: [0.3, 1],
          direction: 'alternate',
          loop: true,
          duration: 400,
          delay: anime.stagger(150),
          easing: 'easeInOutSine'
        });
      }
    } else {
      if (ringsRef.current) {
        ringsRef.current.style.opacity = "0";
        ringsRef.current.style.transform = "scale(1) rotate(0deg)";
      }
      if (dotsRef.current) {
        dotsRef.current.style.opacity = "0";
      }
    }

    return () => {
      if (animeInstanceRef.current) {
        animeInstanceRef.current.pause();
      }
    };
  }, [isRecording, isProcessing]);

  // For non-history mode: show the last user or assistant item only
  const lastContentItem = [...timeline].reverse().find((i) => i.kind !== "tool") as
    | Extract<TimelineItem, { kind: "user" | "assistant" }>
    | undefined;

  const displayTimeline = showChatHistory ? timeline : [];

  // Group timeline items into "Turns" (User prompt + following AI responses/tools)
  const turns: TimelineItem[][] = [];
  let currentTurn: TimelineItem[] = [];

  timeline.forEach((item) => {
    if (item.kind === "user" && currentTurn.length > 0) {
      turns.push(currentTurn);
      currentTurn = [item];
    } else {
      currentTurn.push(item);
    }
  });
  if (currentTurn.length > 0) turns.push(currentTurn);

  const filteredTurns = showChatHistory ? turns : turns.slice(-1);
  const isMasonry = displayMode === "masonry";

  return (
    <div className="flex flex-col w-full min-h-full bg-canvas pb-32">
      {/* Header */}
      <div className="flex justify-between items-start mb-12">
        <div className="flex-1">
          <h1 className="text-display-lg sm:text-display-xl text-ink font-bold tracking-tight-xl">
              Interface de voz para sua interação com LLMs
          </h1>
          <p className="text-heading-md text-mute mt-2">
                Uma interface de voz para descobrir e interagir com ferramentas e agentes de IA em português.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="rounded-full pl-2 pr-4 h-10 border-hairline hover:bg-surface-card transition-all">
                <span className="text-xl mr-2">{activeAgent?.avatar}</span>
                <span className="font-semibold text-body-md text-ink mr-1">{activeAgent?.name}</span>
                <ChevronDown className="w-4 h-4 text-mute" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-[200px] rounded-2xl bg-canvas border-hairline shadow-xl">
              {agents.map((agent) => (
                <DropdownMenuItem
                  key={agent.id}
                  onClick={() => selectAgent(agent.id)}
                  className={cn(
                    "flex items-center gap-3 p-3 cursor-pointer rounded-xl mb-1 last:mb-0",
                    activeAgentId === agent.id ? "bg-primary/10 text-primary" : "hover:bg-surface-card"
                  )}
                >
                  <span className="text-xl">{agent.avatar}</span>
                  <span className="font-medium text-ink flex-1">{agent.name}</span>
                  {activeAgentId === agent.id && <div className="w-2 h-2 rounded-full bg-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <SettingsModal />
        </div>
      </div>

      {/* Discovery Canvas or Bubble View */}
      <div className={cn(
        isMasonry
          ? "columns-1 sm:columns-2 lg:columns-3 xl:columns-4 gap-4 space-y-4"
          : "max-w-3xl mx-auto w-full space-y-8 flex flex-col items-center"
      )}>
        {filteredTurns.map((turn, turnIdx) => (
          <div
            key={turnIdx}
            className={cn(
              isMasonry ? "break-inside-avoid mb-4 inline-block w-full" : "w-full flex flex-col items-center",
              "animate-in fade-in slide-in-from-bottom-4 duration-500"
            )}
            style={{ animationDelay: `${turnIdx * 100}ms` }}
          >
            <div className={cn(
              "p-6 border group transition-all",
              isMasonry
                ? "bg-surface-card rounded-2xl border-hairline hover:border-ash"
                : "bg-surface-elevated rounded-[32px] border-hairline w-full shadow-sm hover:shadow-md"
            )}>
              {turn.map((item, idx) => {
                if (item.kind === "tool") {
                  return (
                    <div key={item.id} className="mt-4 first:mt-0">
                      <ToolCallRow call={item} />
                    </div>
                  );
                }

                const isUser = item.kind === "user";
                return (
                  <div key={idx} className={cn("flex flex-col mb-4 last:mb-0")}>
                    <span className="text-caption-md uppercase tracking-wider text-mute mb-2 flex items-center gap-2">
                      <div className={cn("w-1.5 h-1.5 rounded-full", isUser ? "bg-primary" : "bg-accent-purple")} />
                      {isUser ? "You" : "AI"}
                    </span>
                    <div className={cn("text-body-md text-ink leading-relaxed")}>
                      {isUser ? (
                        <p className="font-semibold text-heading-md">{item.content}</p>
                      ) : item.content ? (
                        <ReactMarkdown
                          components={{
                            p: ({ children }) => {
                              // Only highlight the last turn's assistant message
                              const isLastTurn = turnIdx === filteredTurns.length - 1;
                              if (!isUser && isLastTurn && typeof children === 'string') {
                                return <WordHighlighter text={children} activeWord={playingWord} activeAgentColor={activeAgent?.accentColor} />;
                              }
                              return <p className="mb-3 last:mb-0">{children}</p>;
                            },
                            ul: ({ children }) => <ul className="list-disc pl-5 mb-3 space-y-1">{children}</ul>,
                            ol: ({ children }) => <ol className="list-decimal pl-5 mb-3 space-y-1">{children}</ol>,
                            code: ({ children }) => (
                              <code className="bg-black/5 rounded px-1.5 py-0.5 text-xs font-mono">{children}</code>
                            ),
                            pre: ({ children }) => (
                              <pre className="bg-black/5 rounded-xl p-3 text-xs font-mono overflow-x-auto my-3">{children}</pre>
                            ),
                          }}
                        >
                          {item.content}
                        </ReactMarkdown>
                      ) : (
                        <div className="flex py-2">
                          <Loader2 className="w-5 h-5 animate-spin text-primary" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              {showStats && stats && turnIdx === filteredTurns.length - 1 && (
                <PerformanceStats stats={stats} />
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Floating Assistant Control */}
      <div className="fixed bottom-10 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center">
        {reviewText !== null && (
          <div className="mb-6 w-[90vw] max-w-lg bg-surface-elevated border border-hairline rounded-[32px] p-6 shadow-2xl animate-in zoom-in-95 fade-in duration-300">
            <h3 className="text-caption-md uppercase tracking-widest text-mute mb-4 font-bold">Transcription Review</h3>
            <Textarea
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              className="min-h-[120px] border-hairline rounded-2xl focus-visible:ring-primary text-heading-md leading-relaxed resize-none bg-surface-soft p-4"
              placeholder="What did you say?"
            />
            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="secondary"
                onClick={handleCancelReview}
                className="rounded-full px-6"
              >
                Clear
              </Button>
              <Button
                onClick={handleConfirmReview}
                className="bg-primary text-on-primary rounded-full px-8 hover:bg-primary-pressed shadow-lg"
              >
                <Send className="w-4 h-4 mr-2" /> Send
              </Button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-4 bg-surface-elevated/80 backdrop-blur-xl border border-hairline rounded-full p-2 pr-4 shadow-xl">
          <div className="relative flex items-center justify-center">
            {/* Listening rings */}
            <div
              ref={ringsRef}
              aria-hidden="true"
              className="absolute -inset-5 h-28 w-28 pointer-events-none opacity-0 transition-opacity duration-300"
              style={{ transformOrigin: "50% 50%" }}
            >
              <div
                data-ring
                className="absolute inset-[18px] rounded-full border border-primary/35"
              />
              <div
                data-ring
                className="absolute inset-[10px] rounded-full border border-primary/25"
              />
              <div
                data-ring
                className="absolute inset-[2px] rounded-full border border-primary/15"
              />
              <div
                ref={orbitDotRef}
                className="absolute inset-0"
                style={{ transformOrigin: "50% 50%" }}
              >
                <div className="absolute left-1/2 top-[3px] h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-primary/70 shadow-[0_0_18px_rgba(230,0,35,0.35)]" />
              </div>
            </div>
            {/* Processing dots form */}
            <div
              ref={dotsRef}
              className="absolute bg-surface-soft shadow-inner w-16 h-16 rounded-full pointer-events-none flex items-center justify-center gap-1 opacity-0 transition-opacity duration-300 z-20"
            >
              <div className="w-2 h-2 rounded-full bg-primary" />
              <div className="w-2 h-2 rounded-full bg-primary" />
              <div className="w-2 h-2 rounded-full bg-primary" />
            </div>

            <Button
              onClick={handleMicClick}
              disabled={isProcessing || reviewText !== null}
              className={cn(
                "w-16 h-16 rounded-full transition-all duration-300 relative z-10 overflow-hidden",
                isRecording
                  ? "bg-primary shadow-primary/20 shadow-2xl"
                  : isProcessing
                  ? "opacity-0 scale-90"
                  : "bg-primary hover:bg-primary-pressed hover:scale-105 shadow-md"
              )}
            >
              {isRecording ? (
                <StopCircle className="w-8 h-8 text-on-primary" />
              ) : (
                <Mic className="w-8 h-8 text-on-primary" />
              )}
            </Button>
          </div>

          <div className="flex flex-col pr-2">
            <span className="text-caption-sm font-bold uppercase tracking-widest text-mute">
              {isRecording ? "Listening" : isProcessing ? "Thinking" : "Voice AI"}
            </span>
            <span className="text-body-sm font-medium text-ink/60">
              {isRecording ? "Speak now" : isProcessing ? "Generating..." : "Click to speak"}
            </span>
          </div>

          {!isRecording && timeline.length > 0 && (
            <div className="flex gap-1 pl-2 border-l border-hairline">
              <Button
                variant="ghost"
                size="icon"
                onClick={stopPlayback}
                className="w-10 h-10 rounded-full hover:bg-surface-card"
                title="Stop AI Voice"
              >
                <StopCircle className="w-5 h-5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={clearHistory}
                className="w-10 h-10 rounded-full hover:bg-surface-card text-mute hover:text-error"
                title="Clear history"
              >
                <Trash2 className="w-5 h-5" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

