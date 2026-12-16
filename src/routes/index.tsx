import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@surface/config";
import { Home } from "@surface/Home";

// "/" is the video feed in the Android app and the earning dashboard on the website.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: SITE.title },
      { name: "description", content: SITE.description },
      { property: "og:title", content: SITE.title },
      { property: "og:description", content: SITE.description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return <Home />;
}
