import { createFileRoute } from "@tanstack/react-router";
import { SplashScreen } from "@/components/SplashScreen";
import { VideoFeed } from "@/components/VideoFeed";
import { BottomNav } from "@/components/BottomNav";
import { AuthModal } from "@/components/AuthModal";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Sidoo — Short Video & Real Earning App" },
      { name: "description", content: "Watch short videos, upload content, and earn real AdMob-shared coins with 10-minute fast withdrawal." },
      { property: "og:title", content: "Sidoo — Short Video & Real Earning App" },
      { property: "og:description", content: "Watch short videos, upload content, and earn real AdMob-shared coins with 10-minute fast withdrawal." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="mx-auto min-h-screen max-w-lg bg-background">
      <SplashScreen />
      <VideoFeed />
      <BottomNav />
      <AuthModal />
    </div>
  );
}
