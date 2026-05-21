import { MadeWithDyad } from "@/components/made-with-dyad";
import { VoiceInterface } from "@/components/voice-interface";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen p-8 bg-canvas">
      <main className="w-full max-w-2xl">
        <VoiceInterface />
      </main>
      <div className="mt-8">
        <MadeWithDyad />
      </div>
    </div>
  );
}
