"use client";

import { useState, useEffect, useCallback } from "react";
import { AgentProfile } from "@/lib/message-types";

const AGENTS_STORAGE_KEY = "jade_agents_config";
const ACTIVE_AGENT_ID_KEY = "jade_active_agent_id";

const DEFAULT_AGENT: AgentProfile = {
  id: "default-jade",
  name: "Jade",
  avatar: "✨",
  systemPrompt: "Você é um assistente de IA conversacional prestativo e amigável. Responda sempre em Português (Brasil).\n\n### REGRAS CRÍTICAS PARA VOZ:\n1. NUNCA use Markdown.\n2. Responda em texto simples e fluido.\n3. Escreva números e símbolos por extenso.",
  memoryPrompt: "Foque em lembrar preferências do usuário, nomes de projetos e fatos importantes mencionados na conversa.",
  allowedTools: "*",
  voiceProfile: "pt_BR-faber-medium",
  accentColor: "#e60023", // Pinterest Red
};

export function useAgents() {
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null);

  // Load from storage
  useEffect(() => {
    const storedAgents = localStorage.getItem(AGENTS_STORAGE_KEY);
    const storedActiveId = localStorage.getItem(ACTIVE_AGENT_ID_KEY);

    if (storedAgents) {
      try {
        const parsed = JSON.parse(storedAgents);
        setAgents(parsed);
      } catch {
        setAgents([DEFAULT_AGENT]);
      }
    } else {
      setAgents([DEFAULT_AGENT]);
    }

    if (storedActiveId) {
      setActiveAgentId(storedActiveId);
    } else {
      setActiveAgentId(DEFAULT_AGENT.id);
    }
  }, []);

  // Save to storage
  useEffect(() => {
    if (agents.length > 0) {
      localStorage.setItem(AGENTS_STORAGE_KEY, JSON.stringify(agents));
    }
  }, [agents]);

  useEffect(() => {
    if (activeAgentId) {
      localStorage.setItem(ACTIVE_AGENT_ID_KEY, activeAgentId);
    }
  }, [activeAgentId]);

  const activeAgent = agents.find((a) => a.id === activeAgentId) || agents[0] || DEFAULT_AGENT;

  const updateAgent = useCallback((updatedAgent: AgentProfile) => {
    setAgents((prev) => prev.map((a) => (a.id === updatedAgent.id ? updatedAgent : a)));
  }, []);

  const addAgent = useCallback((newAgent: AgentProfile) => {
    setAgents((prev) => [...prev, newAgent]);
  }, []);

  const deleteAgent = useCallback((id: string) => {
    setAgents((prev) => {
      const filtered = prev.filter((a) => a.id !== id);
      if (filtered.length === 0) return [DEFAULT_AGENT];
      return filtered;
    });
    setActiveAgentId((prev) => (prev === id ? DEFAULT_AGENT.id : prev));
  }, []);

  const selectAgent = useCallback((id: string) => {
    setActiveAgentId(id);
  }, []);

  // --- Memory Management ---
  const [memory, setMemory] = useState<Record<string, any>>({});
  
  const getMemoryKey = (id: string) => `jade_memory_agent_${id}`;

  useEffect(() => {
    if (activeAgentId) {
      const storedMemory = localStorage.getItem(getMemoryKey(activeAgentId));
      if (storedMemory) {
        try {
          setMemory(JSON.parse(storedMemory));
        } catch {
          setMemory({});
        }
      } else {
        setMemory({});
      }
    }
  }, [activeAgentId]);

  const updateMemory = useCallback((key: string, value: any) => {
    setMemory((prev) => {
      const next = { ...prev, [key]: value };
      if (activeAgentId) {
        localStorage.setItem(getMemoryKey(activeAgentId), JSON.stringify(next));
      }
      return next;
    });
  }, [activeAgentId]);

  return {
    agents,
    activeAgent,
    activeAgentId,
    updateAgent,
    addAgent,
    deleteAgent,
    selectAgent,
    memory,
    updateMemory,
  };
}
