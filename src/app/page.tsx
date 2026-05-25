import { MadeWithDyad } from "@/components/made-with-dyad";
import { VoiceInterface } from "@/components/voice-interface";

export default function Home() {
  return (
    <div className="flex flex-col min-h-screen bg-canvas">
      <main className="flex-1 w-full max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <VoiceInterface />
      </main>
      <footer className="py-8">
        <MadeWithDyad />
      </footer>
    </div>
  );
}
