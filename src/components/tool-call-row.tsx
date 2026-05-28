"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Loader2, Wrench, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TimelineItem } from "@/lib/message-types";

type ToolItem = Extract<TimelineItem, { kind: "tool" }>;

interface ToolCallRowProps {
  call: ToolItem;
}

export function ToolCallRow({ call }: ToolCallRowProps) {
  const [expanded, setExpanded] = useState(false);
  const isInProgress = call.result === undefined;
  const isError = call.isError === true;

  const label = call.mcpServer ? `${call.mcpServer} / ${call.name}` : call.name;

  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border text-sm overflow-hidden transition-all duration-300",
        isError ? "border-error/30 bg-error/5" : "border-hairline bg-surface-soft hover:bg-hairline-soft"
      )}
    >
      <button
        onClick={() => !isInProgress && setExpanded((e) => !e)}
        className={cn(
          "flex items-center gap-2 px-4 py-3 text-left w-full",
          !isInProgress && "cursor-pointer",
          isInProgress && "cursor-default"
        )}
      >
        {isInProgress ? (
          <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
        ) : isError ? (
          <AlertCircle className="w-4 h-4 text-error shrink-0" />
        ) : (
          <Wrench className="w-4 h-4 text-mute shrink-0" />
        )}

        <span className={cn("flex-1 font-mono text-xs truncate", isError ? "text-error-deep font-bold" : "text-ink")}>
          {label}
        </span>

        {!isInProgress && call.durationMs !== undefined && (
          <span className="text-[10px] uppercase font-bold text-mute shrink-0">{call.durationMs}ms</span>
        )}

        {!isInProgress && (
          expanded
            ? <ChevronDown className="w-4 h-4 text-mute shrink-0" />
            : <ChevronRight className="w-4 h-4 text-mute shrink-0" />
        )}
      </button>

      {expanded && !isInProgress && (
        <div className="border-t border-hairline px-4 py-3 space-y-3 bg-white/50">
          <div>
            <p className="text-[10px] text-mute uppercase tracking-widest font-bold mb-1.5">Arguments</p>
            <pre className="text-xs bg-black/5 rounded-xl p-3 overflow-x-auto whitespace-pre-wrap break-all font-mono">
              {JSON.stringify(call.args, null, 2)}
            </pre>
          </div>
          <div>
            <p className="text-[10px] text-mute uppercase tracking-widest font-bold mb-1.5">Result</p>
            <pre className={cn(
              "text-xs rounded-xl p-3 overflow-x-auto whitespace-pre-wrap break-all font-mono",
              isError ? "bg-error/10 text-error-deep underline decoration-error/20" : "bg-black/5"
            )}>
              {call.result ?? ""}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
