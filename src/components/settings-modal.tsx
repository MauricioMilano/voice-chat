"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Settings, RefreshCw, Loader2 } from "lucide-react";
import { useSettings } from "@/hooks/use-settings";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export function SettingsModal() {
  const { 
    apiUrl, setApiUrl, 
    apiKey, setApiKey, 
    model, setModel, 
    reviewSTT, setReviewSTT, 
    showChatHistory, setShowChatHistory,
    saveSettings 
  } = useSettings();
  const [models, setModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [open, setOpen] = useState(false);

  const fetchModels = async () => {
    setIsLoadingModels(true);
    try {
      const response = await fetch(`${apiUrl}/models`, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
      });
      if (!response.ok) throw new Error("Failed to fetch models");
      const data = await response.json();
      const modelNames = data.data.map((m: any) => m.id);
      setModels(modelNames);
      if (modelNames.length > 0 && !model) {
        setModel(modelNames[0]);
      }
      toast.success("Models updated");
    } catch (error) {
      console.error(error);
      toast.error("Could not fetch models. Check URL and API Key.");
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleSave = () => {
    saveSettings();
    setOpen(false);
    toast.success("Settings saved");
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="rounded-full border-hairline">
          <Settings className="w-5 h-5 text-muted" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px] bg-canvas border-hairline">
        <DialogHeader>
          <DialogTitle className="text-title-md font-normal text-ink">API Configuration</DialogTitle>
        </DialogHeader>
        <div className="grid gap-6 py-4">
          <div className="grid gap-2">
            <Label htmlFor="url" className="text-body-md font-medium">Server URL (LM Studio / OpenAI)</Label>
            <Input
              id="url"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              placeholder="http://localhost:1234/v1"
              className="border-hairline focus:ring-info-border"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="key" className="text-body-md font-medium">API Key</Label>
            <Input
              id="key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="lm-studio"
              className="border-hairline focus:ring-info-border"
            />
          </div>
          <div className="grid gap-2">
            <Label className="text-body-md font-medium">Model</Label>
            <div className="flex gap-2">
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger className="flex-1 border-hairline">
                  <SelectValue placeholder="Select a model" />
                </SelectTrigger>
                <SelectContent>
                  {models.length > 0 ? (
                    models.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>No models found</SelectItem>
                  )}
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                size="icon" 
                onClick={fetchModels} 
                disabled={isLoadingModels}
                className="border-hairline"
              >
                {isLoadingModels ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <RefreshCw className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
          <div className="flex items-center justify-between space-x-2 py-2 border-t border-hairline pt-6">
            <div className="flex flex-col space-y-1">
              <Label htmlFor="review-stt" className="text-body-md font-medium">Review Transcription</Label>
              <p className="text-caption text-muted">Confirm or edit text before sending to AI</p>
            </div>
            <Switch
              id="review-stt"
              checked={reviewSTT}
              onCheckedChange={setReviewSTT}
            />
          </div>

          <div className="flex items-center justify-between space-x-2 py-2 border-t border-hairline pt-6">
            <div className="flex flex-col space-y-1">
              <Label htmlFor="show-chat" className="text-body-md font-medium">Show Chat History</Label>
              <p className="text-caption text-muted">Display conversation balance as chat bubbles</p>
            </div>
            <Switch
              id="show-chat"
              checked={showChatHistory}
              onCheckedChange={setShowChatHistory}
            />
          </div>
        </div>
        <div className="flex justify-end pt-4">
          <Button onClick={handleSave} className="bg-primary text-on-primary rounded-lg px-8">
            Save Changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
