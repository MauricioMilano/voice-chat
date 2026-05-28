import React from 'react';
import { cn } from "@/lib/utils";

interface WordHighlighterProps {
  text: string;
  activeWord: string | null;
  activeAgentColor?: string;
}

export const WordHighlighter: React.FC<WordHighlighterProps> = ({ 
  text, 
  activeWord,
  activeAgentColor = "#e60023" // Pinterest Red
}) => {
  const content = Array.isArray(text) ? text.join('') : text;
  if (!activeWord || !content) return <p className="mb-3 last:mb-0">{content}</p>;

  // Split text into words, preserving spaces and punctuation
  const words = content.split(/(\s+)/);

  return (
    <p className="mb-3 last:mb-0">
      {words.map((part, index) => {
        const isMatch = activeWord && part.trim().toLowerCase() === activeWord.trim().toLowerCase();
        
        return (
          <span
            key={index}
            className={cn(
              "transition-all duration-150 rounded-lg inline-block",
              isMatch 
                ? "bg-[#e60023] text-white shadow-md scale-105 mx-1 px-2 py-0.5" 
                : "text-inherit px-0.5"
            )}
            style={isMatch ? { backgroundColor: activeAgentColor } : {}}
          >
            {part}
          </span>
        );
      })}
    </p>
  );
};
