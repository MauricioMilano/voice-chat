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

  const stopPlayback = useCallback(() => {
    if (currentAudioSourceRef.current) {
      currentAudioSourceRef.current.stop();
      currentAudioSourceRef.current = null;
    }
  }, []);

  const playAudio = useCallback(async (base64Audio: string) => {
    stopPlayback();

    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }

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
    source.start(0);
    currentAudioSourceRef.current = source;
  }, [stopPlayback]);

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

      const data = await response.json();

      if (data.userText) {
        console.log("Frontend received userText:", data.userText);
        setMessages(prev => [...prev, { role: "user", content: data.userText }]);
      }
      if (data.assistantText) {
        console.log("Frontend received assistantText:", data.assistantText);
        setMessages(prev => [...prev, { role: "assistant", content: data.assistantText }]);
        if (data.audio) {
          await playAudio(data.audio);
        }
      }
    } catch (err) {
      console.error("Failed to process speech", err);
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

      const data = await response.json();

      if (data.assistantText) {
        setMessages(prev => [...prev, { role: "assistant", content: data.assistantText }]);
        if (data.audio) {
          await playAudio(data.audio);
        }
      }
    } catch (err) {
      console.error("Failed to get response", err);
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
