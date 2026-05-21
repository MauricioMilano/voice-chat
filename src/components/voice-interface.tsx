"use client";

import { useSpeech } from "@/hooks/use-speech";
import { Button } from "@/components/ui/button";
import { Mic, MicOff, Loader2, StopCircle, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useEffect, useRef } from "react";
import { SettingsModal } from "./settings-modal";

export function VoiceInterface() {

  const {
    isRecording,
    isProcessing,
    messages,
    startRecording,
    stopRecording,
    stopPlayback,
  } = useSpeech();

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [messages]);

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
        <div className="space-y-6">
          {messages.length === 0 && (
            <div className="text-center py-20 text-muted">
              <p className="text-title-sm">Hold the button below to start talking.</p>
            </div>
          )}
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={cn(
                "flex flex-col max-w-[85%]",
                msg.role === "user" ? "ml-auto items-end" : "mr-auto items-start"
              )}
            >
              <span className="text-caption text-muted mb-1 uppercase tracking-wider">
                {msg.role === "user" ? "You" : "AI"}
              </span>
              <div
                className={cn(
                  "p-4 rounded-lg text-body-md",
                  msg.role === "user"
                    ? "bg-primary text-on-primary"
                    : "bg-surface-soft text-ink border border-hairline"
                )}
              >
                {msg.content}
              </div>
            </div>
          ))}
          {isProcessing && (
            <div className="flex items-center space-x-2 text-muted animate-pulse">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="text-body-md italic">Thinking...</span>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Controls */}
      <div className="p-8 bg-canvas border-t border-hairline flex flex-col items-center space-y-4">
        <div className="flex items-center space-x-4">
          <Button
            onMouseDown={startRecording}
            onMouseUp={stopRecording}
            onMouseLeave={stopRecording}
            onTouchStart={startRecording}
            onTouchEnd={stopRecording}
            className={cn(
              "w-20 h-20 rounded-full transition-all duration-200",
              isRecording 
                ? "bg-signature-coral scale-110 shadow-lg" 
                : "bg-primary"
            )}
            disabled={isProcessing}
          >
            {isRecording ? (
              <MicOff className="w-8 h-8 text-on-primary" />
            ) : (
              <Mic className="w-8 h-8 text-on-primary" />
            )}
          </Button>

          {messages.length > 0 && !isRecording && (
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
        </div>
        
        <p className="text-caption text-muted font-medium">
          {isRecording ? "RECORDING..." : isProcessing ? "PROCESSING..." : "HOLD TO SPEAK"}
        </p>

        {isRecording && (
          <div className="flex space-x-1 items-center h-4">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 bg-signature-coral rounded-full animate-pulse"
                style={{ 
                  height: `${Math.random() * 100}%`,
                  animationDelay: `${i * 0.1}s`
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
