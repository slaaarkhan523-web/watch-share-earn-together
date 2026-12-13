import { describe, expect, it, vi } from "vitest";
import { adMobSignedParts, derToRawSignature, verifyAdMobRewardSignature } from "@/lib/admob-ssv";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function rawToDer(raw: Uint8Array): Uint8Array {
  const integer = (input: Uint8Array) => {
    let start = 0;
    while (start < input.length - 1 && input[start] === 0) start += 1;
    let value = input.slice(start);
    if ((value[0] ?? 0) & 0x80) value = Uint8Array.from([0, ...value]);
    return Uint8Array.from([0x02, value.length, ...value]);
  };
  const r = integer(raw.slice(0, 32));
  const s = integer(raw.slice(32, 64));
  return Uint8Array.from([0x30, r.length + s.length, ...r, ...s]);
}

describe("AdMob signed server verification", () => {
  it("accepts a valid Google-style ECDSA signature and rejects changed reward data", async () => {
    const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, [
      "sign",
      "verify",
    ]);
    const content =
      "ad_unit=ca-app-pub-real/rewarded&custom_data=sidoo_coins_v1&transaction_id=tx-1&user_id=6c4a6f32-d1f4-4f24-a658-870dc475b4f6";
    const raw = new Uint8Array(
      await crypto.subtle.sign(
        { name: "ECDSA", hash: "SHA-256" },
        pair.privateKey,
        new TextEncoder().encode(content),
      ),
    );
    const signature = bytesToBase64(rawToDer(raw))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
    const url = `https://sidoo.app/api/public/admob-reward?${content}&signature=${signature}&key_id=123456`;
    const publicKey = bytesToBase64(
      new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)),
    );
    const keyResponse = new Response(
      JSON.stringify({ keys: [{ keyId: 123456, base64: publicKey }] }),
      { status: 200 },
    );
    const fetchKeys = vi.fn().mockResolvedValue(keyResponse);

    expect(await verifyAdMobRewardSignature(url, fetchKeys)).toBe(true);
    expect(
      await verifyAdMobRewardSignature(
        url.replace("transaction_id=tx-1", "transaction_id=tx-2"),
        fetchKeys,
      ),
    ).toBe(false);
  });

  it("rejects missing signature fields without contacting Google", async () => {
    const fetchKeys = vi.fn();
    expect(
      adMobSignedParts("https://sidoo.app/api/public/admob-reward?transaction_id=tx-1"),
    ).toBeNull();
    expect(
      await verifyAdMobRewardSignature(
        "https://sidoo.app/api/public/admob-reward?transaction_id=tx-1",
        fetchKeys,
      ),
    ).toBe(false);
    expect(fetchKeys).not.toHaveBeenCalled();
  });

  it("rejects malformed DER signatures", () => {
    expect(derToRawSignature(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]))).toBeNull();
  });
});
