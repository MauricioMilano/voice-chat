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
        "flex flex-col rounded-xl border text-sm overflow-hidden",
        isError ? "border-red-300 bg-red-50" : "border-hairline bg-surface-soft"
      )}
    >
      <button
        onClick={() => !isInProgress && setExpanded((e) => !e)}
        className={cn(
          "flex items-center gap-2 px-3 py-2 text-left w-full",
          !isInProgress && "hover:bg-black/5 cursor-pointer",
          isInProgress && "cursor-default"
        )}
      >
        {isInProgress ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
        ) : isError ? (
          <AlertCircle className="w-3.5 h-3.5 text-red-500 shrink-0" />
        ) : (
          <Wrench className="w-3.5 h-3.5 text-muted shrink-0" />
        )}

        <span className={cn("flex-1 font-mono text-xs truncate", isError ? "text-red-700" : "text-ink")}>
          {label}
        </span>

        {!isInProgress && call.durationMs !== undefined && (
          <span className="text-caption text-muted shrink-0">{call.durationMs}ms</span>
        )}

        {!isInProgress && (
          expanded
            ? <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
            : <ChevronRight className="w-3.5 h-3.5 text-muted shrink-0" />
        )}
      </button>

      {expanded && !isInProgress && (
        <div className="border-t border-hairline px-3 py-2 space-y-2">
          <div>
            <p className="text-caption text-muted uppercase tracking-wider mb-1">Arguments</p>
            <pre className="text-xs bg-black/5 rounded p-2 overflow-x-auto whitespace-pre-wrap break-all">
              {JSON.stringify(call.args, null, 2)}
            </pre>
          </div>
          <div>
            <p className="text-caption text-muted uppercase tracking-wider mb-1">Result</p>
            <pre className={cn(
              "text-xs rounded p-2 overflow-x-auto whitespace-pre-wrap break-all",
              isError ? "bg-red-100 text-red-800" : "bg-black/5"
            )}>
              {call.result ?? ""}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
