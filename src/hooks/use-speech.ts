"use client";

import { useState, useCallback, useRef } from "react";

export function useSpeech(options?: { onStop?: (blob: Blob) => void }) {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioQueueRef = useRef<string[]>([]);
  const isPlayingRef = useRef(false);

  const stopPlayback = useCallback(() => {
    if (currentAudioSourceRef.current) {
      try {
        currentAudioSourceRef.current.stop();
      } catch (e) {
        // Already stopped
      }
      currentAudioSourceRef.current = null;
    }
    audioQueueRef.current = [];
    isPlayingRef.current = false;
  }, []);

  const processAudioQueue = useCallback(async () => {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) {
      return;
    }

    isPlayingRef.current = true;
    const base64Audio = audioQueueRef.current.shift()!;

    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

    try {
      const binaryString = window.atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const audioData = bytes.buffer;
      const audioBuffer = await audioContextRef.current.decodeAudioData(audioData);

      const source = audioContextRef.current.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioContextRef.current.destination);
      
      source.onended = () => {
        isPlayingRef.current = false;
        processAudioQueue();
      };

      source.start(0);
      currentAudioSourceRef.current = source;
    } catch (err) {
      console.error("Failed to play audio chunk", err);
      isPlayingRef.current = false;
      processAudioQueue();
    }
  }, []);

  const playAudio = useCallback(async (base64Audio: string) => {
    audioQueueRef.current.push(base64Audio);
    processAudioQueue();
  }, [processAudioQueue]);

  const startRecording = useCallback(async () => {
    stopPlayback();
    audioChunksRef.current = [];
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        if (audioChunksRef.current.length === 0) {
          return;
        }
        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size < 1000) { // Less than ~1KB is likely nothing
          return;
        }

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
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
    }
  }, [isRecording]);

  const sendAudioToBackend = async (audioBlob: Blob) => {
    setIsProcessing(true);
    const formData = new FormData();
    formData.append("audio", audioBlob);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        body: formData,
      });

      if (!response.body) throw new Error("No response body");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      let responseBuffer = "";
      
      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        responseBuffer += decoder.decode(value, { stream: true });
        const lines = responseBuffer.split(/\r?\n/);
        responseBuffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const data = JSON.parse(line);
            if (data.text) {
              assistantContent += (assistantContent ? " " : "") + data.text;
              setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1].content = assistantContent;
                return newMessages;
              });
            }
            if (data.audio) {
              await playAudio(data.audio);
            }
          } catch (e) {
            // Partial JSON
          }
        }
      }

      if (responseBuffer.trim()) {
        try {
          const data = JSON.parse(responseBuffer.trim());
          if (data.text) {
            assistantContent += (assistantContent ? " " : "") + data.text;
            setMessages(prev => {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1].content = assistantContent;
              return newMessages;
            });
          }
          if (data.audio) {
            await playAudio(data.audio);
          }
        } catch (e) {
          console.error("Failed to parse buffered response chunk", e);
        }
      }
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
      const response = await fetch("/api/chat?only_stt=true", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      return data.userText || "";
    } catch (err) {
      console.error("Failed to transcribe", err);
      return "";
    } finally {
      setIsProcessing(false);
    }
  };

  const sendTextToBackend = async (text: string) => {
    setIsProcessing(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });

      if (!response.body) throw new Error("No response body");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      let responseBuffer = "";
      
      setMessages(prev => [...prev, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        responseBuffer += decoder.decode(value, { stream: true });
        const lines = responseBuffer.split(/\r?\n/);
        responseBuffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const data = JSON.parse(line);
            if (data.text) {
              assistantContent += (assistantContent ? " " : "") + data.text;
              setMessages(prev => {
                const newMessages = [...prev];
                newMessages[newMessages.length - 1].content = assistantContent;
                return newMessages;
              });
            }
            if (data.audio) {
              await playAudio(data.audio);
            }
          } catch (e) {
            // Partial JSON
          }
        }
      }

      if (responseBuffer.trim()) {
        try {
          const data = JSON.parse(responseBuffer.trim());
          if (data.text) {
            assistantContent += (assistantContent ? " " : "") + data.text;
            setMessages(prev => {
              const newMessages = [...prev];
              newMessages[newMessages.length - 1].content = assistantContent;
              return newMessages;
            });
          }
          if (data.audio) {
            await playAudio(data.audio);
          }
        } catch (e) {
          console.error("Failed to parse buffered response chunk", e);
        }
      }
    } catch (err) {
      console.error("Failed to process text stream", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return {
    isRecording,
    isProcessing,
    messages,
    setMessages,
    startRecording,
    stopRecording,
    stopPlayback,
    transcribeAudio,
    sendTextToBackend,
    sendAudioToBackend
  };
}
