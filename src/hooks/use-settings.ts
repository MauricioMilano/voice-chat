"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

interface SettingsContextType {
  apiUrl: string;
  apiKey: string;
  model: string;
  setApiUrl: (url: string) => void;
  setApiKey: (key: string) => void;
  setModel: (model: string) => void;
  saveSettings: () => void;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [apiUrl, setApiUrl] = useState("http://localhost:1234/v1");
  const [apiKey, setApiKey] = useState("lm-studio");
  const [model, setModel] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem("voice-ai-settings");
    if (saved) {
      const { apiUrl: sUrl, apiKey: sKey, model: sModel } = JSON.parse(saved);
      setApiUrl(sUrl || "http://localhost:1234/v1");
      setApiKey(sKey || "lm-studio");
      setModel(sModel || "");
    }
  }, []);

  const saveSettings = () => {
    localStorage.setItem("voice-ai-settings", JSON.stringify({ apiUrl, apiKey, model }));
    // Also set cookies so the server side can read them
    document.cookie = `api_url=${apiUrl}; path=/`;
    document.cookie = `api_key=${apiKey}; path=/`;
    document.cookie = `api_model=${model}; path=/`;
  };

  return (
    <SettingsContext.Provider value={{ apiUrl, apiKey, model, setApiUrl, setApiKey, setModel, saveSettings }}>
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
