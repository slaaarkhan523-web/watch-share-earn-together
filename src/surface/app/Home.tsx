import { useSearch } from "@tanstack/react-router";
import { SplashScreen } from "@/components/SplashScreen";
import { VideoFeed } from "@/components/VideoFeed";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export function Home() {
  const { feed } = useSearch({ from: "/" });
  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-background">
      <SplashScreen />
      <VideoFeed following={feed === "following"} />
      <BottomNav />
      <AuthModal />
    </div>
  );
}
