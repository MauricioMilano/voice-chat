"use client";

import { useSpeech } from "@/hooks/use-speech";
import { useSettings } from "@/hooks/use-settings";
import { Button } from "@/components/ui/button";
import { Mic, Loader2, StopCircle, Send, X, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEffect, useRef, useState } from "react";
import { SettingsModal } from "./settings-modal";
import { Textarea } from "@/components/ui/textarea";
import { ToolCallRow } from "./tool-call-row";
import ReactMarkdown from "react-markdown";
import type { TimelineItem } from "@/lib/message-types";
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

export function VoiceInterface() {
  const { reviewSTT, showChatHistory, showStats } = useSettings();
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
  } = useSpeech({
    onStop: async (blob) => {
      if (reviewSTT) {
        const text = await transcribeAudio(blob);
        setReviewText(text);
      } else {
        await sendAudioToBackend(blob);
      }
    },
  });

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

  // For non-history mode: show the last user or assistant item only
  const lastContentItem = [...timeline].reverse().find((i) => i.kind !== "tool") as
    | Extract<TimelineItem, { kind: "user" | "assistant" }>
    | undefined;

  const displayTimeline = showChatHistory ? timeline : [];

  return (
    <div className="flex flex-col h-[80vh] w-full max-w-2xl mx-auto bg-white border border-hairline rounded-lg overflow-hidden shadow-sm">
      {/* Header */}
      <div className="p-6 border-b border-hairline bg-canvas flex justify-between items-center">
        <div>
          <h1 className="text-display-md text-ink font-normal">Voice AI Assistant</h1>
          <p className="text-body-md text-muted mt-2">GPU-Accelerated Conversational Interface</p>
        </div>
        <SettingsModal />
      </div>

      {/* Message List */}
      <ScrollArea className="flex-1 p-6" ref={scrollRef}>
        <div className="space-y-3 pb-4">
          {timeline.length === 0 && !reviewText && (
            <div className="text-center py-20 text-muted">
              <p className="text-title-sm">Click the button below to start talking.</p>
            </div>
          )}

          {displayTimeline.map((item, idx) => {
            if (item.kind === "tool") {
              return (
                <div key={item.id} className="mr-auto w-full max-w-[85%]">
                  <ToolCallRow call={item} />
                </div>
              );
            }

            const isUser = item.kind === "user";
            return (
              <div
                key={idx}
                className={cn(
                  "flex flex-col max-w-[85%] animate-in fade-in slide-in-from-bottom-2",
                  isUser ? "ml-auto items-end" : "mr-auto items-start"
                )}
              >
                <span className="text-caption text-muted mb-1 uppercase tracking-wider">
                  {isUser ? "You" : "AI"}
                </span>
                <div
                  className={cn(
                    "p-4 rounded-2xl text-body-md shadow-sm min-h-[1.5rem]",
                    isUser
                      ? "bg-primary text-on-primary rounded-tr-none"
                      : "bg-surface-soft text-ink border border-hairline rounded-tl-none"
                  )}
                >
                  {isUser ? (
                    item.content
                  ) : item.content ? (
                    <ReactMarkdown
                      components={{
                        p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                        ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
                        ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
                        code: ({ children }) => (
                          <code className="bg-black/10 rounded px-1 py-0.5 text-xs font-mono">{children}</code>
                        ),
                        pre: ({ children }) => (
                          <pre className="bg-black/10 rounded p-2 text-xs font-mono overflow-x-auto my-2">{children}</pre>
                        ),
                        strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                      }}
                    >
                      {item.content}
                    </ReactMarkdown>
                  ) : (
                    <Loader2 className="w-4 h-4 animate-spin text-muted" />
                  )}
                </div>
              </div>
            );
          })}

          {/* Non-history mode: show last message as large card */}
          {!showChatHistory && lastContentItem && (
            <div className="flex flex-col items-center justify-center h-full text-center space-y-4 animate-in fade-in zoom-in-95">
              <div className="bg-surface-soft p-6 rounded-full border border-hairline shadow-inner">
                <p className="text-display-sm text-ink italic leading-relaxed">
                  &ldquo;{lastContentItem.content}&rdquo;
                </p>
              </div>
              <span className="text-caption text-muted uppercase tracking-widest font-semibold">
                {lastContentItem.kind === "user" ? "You said" : "AI Response"}
              </span>
            </div>
          )}

          {reviewText !== null && (
            <div className="flex flex-col max-w-[90%] ml-auto items-end animate-in fade-in slide-in-from-bottom-2">
              <span className="text-caption text-muted mb-1 uppercase tracking-wider">Review Transcription</span>
              <div className="w-full bg-canvas border-2 border-primary rounded-2xl p-3 shadow-md space-y-3 rounded-tr-none">
                <Textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="min-h-[80px] border-none focus-visible:ring-0 resize-none text-body-md bg-transparent"
                  placeholder="What did you say?"
                />
                <div className="flex justify-end gap-2 pr-1 pb-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleCancelReview}
                    className="text-muted hover:text-error hover:bg-error/10 hover:border-error/20 rounded-lg"
                  >
                    <X className="w-4 h-4 mr-1" /> Clear
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleConfirmReview}
                    className="bg-primary text-on-primary rounded-lg shadow-sm hover:translate-y-[-1px] transition-transform"
                  >
                    <Send className="w-4 h-4 mr-1" /> Send
                  </Button>
                </div>
              </div>
            </div>
          )}
          {showStats && stats && <PerformanceStats stats={stats} />}
          {isProcessing && !reviewText && (
            <div
              className={cn(
                "flex items-center space-x-2 text-muted animate-pulse",
                showChatHistory ? "mr-auto" : "justify-center w-full mt-8"
              )}
            >
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-body-md font-medium">Processing...</span>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Controls */}
      <div className="p-8 bg-canvas border-t border-hairline flex flex-col items-center space-y-4">
        <div className="flex items-center space-x-4">
          <Button
            onClick={handleMicClick}
            className={cn(
              "w-20 h-20 rounded-full transition-all duration-200",
              isRecording ? "bg-signature-coral scale-110 shadow-lg" : "bg-primary"
            )}
            disabled={isProcessing || reviewText !== null}
          >
            {isRecording ? (
              <StopCircle className="w-8 h-8 text-on-primary" />
            ) : (
              <Mic className="w-8 h-8 text-on-primary" />
            )}
          </Button>

          {timeline.length > 0 && !isRecording && (
            <Button
              variant="outline"
              size="icon"
              onClick={stopPlayback}
              className="w-12 h-12 rounded-full border-hairline text-ink"
              title="Stop AI Voice"
            >
              <StopCircle className="w-6 h-6" />
            </Button>
          )}

          {timeline.length > 0 && !isRecording && !isProcessing && (
            <Button
              variant="outline"
              size="icon"
              onClick={clearHistory}
              className="w-12 h-12 rounded-full border-hairline text-muted hover:text-destructive"
              title="Clear conversation"
            >
              <Trash2 className="w-5 h-5" />
            </Button>
          )}
        </div>

        <p className="text-caption text-muted font-medium">
          {isRecording ? "RECORDING..." : isProcessing ? "PROCESSING..." : "CLICK TO SPEAK"}
        </p>

        {isRecording && (
          <div className="flex space-x-1 items-center h-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 bg-signature-coral rounded-full animate-pulse"
                style={{ height: `${Math.random() * 100}%`, animationDelay: `${i * 0.1}s` }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
