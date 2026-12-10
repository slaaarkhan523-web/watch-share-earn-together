import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const explainPayoutIssue = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator(z.object({ message: z.string().trim().min(3).max(2000) }))
  .handler(async ({ data, context }) => {
    const { authorizeAdmin } = await import("./admin.server");
    const access = await authorizeAdmin(context.supabase, context.userId, "settings");
    if (!access.mainAdmin) throw new Error("Only the Main Admin can use this");
    const { streamResponse, GatewayError, PaymentRequiredError } = await import("@lovable.dev/ai-gateway");
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        instructions: "You help the owner of Sidoo, a Pakistani video app, understand payout provider errors and statuses from Bank, Easypaisa or JazzCash business accounts. Explain in simple English what the message likely means, then give 2-5 safe next steps (check balance, verify account details, contact provider support, retry later). Never tell them to send money, never ask for passwords, PINs, OTPs or API keys, and say you cannot send money. If the text contains secrets, warn them not to share them. Keep it short.",
        input: data.message,
      });
      let text = "";
      for await (const event of stream) if (event.type === "response.output_text.delta") text += event.delta;
      return { text: text.trim() || "No explanation was returned. Please try again." };
    } catch (e) {
      if (e instanceof GatewayError) { console.error("payout help", e.code, e.ids); throw new Error(e instanceof PaymentRequiredError ? "AI credits are used up. Add credits and try again." : "The AI helper is unavailable right now. Try again later."); }
      throw e;
    }
  });
