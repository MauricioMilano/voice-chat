"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface SettingsContextType {
  apiUrl: string;
  apiKey: string;
  model: string;
  reviewSTT: boolean;
  showChatHistory: boolean;
  setApiUrl: (url: string) => void;
  setApiKey: (key: string) => void;
  setModel: (model: string) => void;
  setReviewSTT: (review: boolean) => void;
  setShowChatHistory: (show: boolean) => void;
  saveSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [apiUrl, setApiUrl] = useState("http://localhost:1234/v1");
  const [apiKey, setApiKey] = useState("lm-studio");
  const [model, setModel] = useState("");
  const [reviewSTT, setReviewSTT] = useState(false);
  const [showChatHistory, setShowChatHistory] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem("voice-ai-settings");
    if (saved) {
      const { apiUrl: sUrl, apiKey: sKey, model: sModel, reviewSTT: sReview, showChatHistory: sShowHistory } = JSON.parse(saved);
      setApiUrl(sUrl || "http://localhost:1234/v1");
      setApiKey(sKey || "lm-studio");
      setModel(sModel || "");
      setReviewSTT(sReview || false);
      setShowChatHistory(sShowHistory !== undefined ? sShowHistory : true);
    }
  }, []);

  const saveSettings = () => {
    localStorage.setItem("voice-ai-settings", JSON.stringify({ apiUrl, apiKey, model, reviewSTT, showChatHistory }));
    // Also set cookies so the server side can read them
    document.cookie = `api_url=${apiUrl}; path=/`;
    document.cookie = `api_key=${apiKey}; path=/`;
    document.cookie = `api_model=${model}; path=/`;
    document.cookie = `review_stt=${reviewSTT}; path=/`;
    document.cookie = `show_chat_history=${showChatHistory}; path=/`;
  };

  return (
    <SettingsContext.Provider value={{ 
      apiUrl, apiKey, model, reviewSTT, showChatHistory,
      setApiUrl, setApiKey, setModel, setReviewSTT, setShowChatHistory, 
      saveSettings 
    }}>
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
