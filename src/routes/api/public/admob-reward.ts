import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { verifyAdMobRewardSignature } from "@/lib/admob-ssv";

const callbackSchema = z.object({
  ad_unit: z.string().trim().min(1).max(512),
  custom_data: z.literal("sidoo_coins_v1"),
  transaction_id: z.string().trim().min(1).max(512),
  user_id: z.string().uuid(),
});

/** AdMob's signed SSV callback is the only rewarded-ad path that can mint coins. */
export const Route = createFileRoute("/api/public/admob-reward")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const params = new URL(request.url).searchParams;
        const parsed = callbackSchema.safeParse(Object.fromEntries(params));
        if (!parsed.success) return new Response("Bad request", { status: 400 });
        if (!(await verifyAdMobRewardSignature(request.url)))
          return new Response("Invalid signature", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: settings, error: settingsError } = await supabaseAdmin
          .from("app_settings")
          .select("admob_rewarded_id")
          .eq("id", 1)
          .single();
        if (settingsError) {
          console.error("AdMob reward settings could not be read");
          return new Response("Temporarily unavailable", { status: 503 });
        }
        if (parsed.data.ad_unit !== settings.admob_rewarded_id.trim())
          return new Response("Wrong ad unit", { status: 400 });

        const { data, error } = await supabaseAdmin.rpc("credit_verified_ad_reward", {
          p_user_id: parsed.data.user_id,
          p_transaction_id: parsed.data.transaction_id,
        });
        if (error) {
          console.error("Verified AdMob reward could not be credited", error.message);
          return new Response("Temporarily unavailable", { status: 503 });
        }
        return Response.json({ ok: true, coins: Number(data ?? 0) });
      },
    },
  },
});
