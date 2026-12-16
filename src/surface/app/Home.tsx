import { SplashScreen } from "@/components/SplashScreen";
import { VideoFeed } from "@/components/VideoFeed";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export function Home() {
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background">
      <SplashScreen />
      <VideoFeed />
      <BottomNav />
      <AuthModal />
    </div>
  );
}
