const VERIFIER_KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json";
const textEncoder = new TextEncoder();

type SignedParts = { content: string; signature: string; keyId: string };

/** Matches Google's verifier: signature and key_id must be the final two parameters. */
export function adMobSignedParts(url: string): SignedParts | null {
  const queryStart = url.indexOf("?");
  if (queryStart < 0) return null;
  const query = url.slice(queryStart + 1);
  const signatureStart = query.indexOf("signature=");
  if (signatureStart <= 0 || query[signatureStart - 1] !== "&") return null;
  const content = query.slice(0, signatureStart - 1);
  const signatureAndKey = query.slice(signatureStart);
  const keyStart = signatureAndKey.indexOf("key_id=");
  if (keyStart <= 0 || signatureAndKey[keyStart - 1] !== "&") return null;
  const signature = signatureAndKey.slice("signature=".length, keyStart - 1);
  const keyId = signatureAndKey.slice(keyStart + "key_id=".length);
  if (!content || !signature || !/^\d+$/.test(keyId)) return null;
  return { content, signature, keyId };
}

function decodeBase64(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

/** Web Crypto expects raw r||s, while AdMob signs with ASN.1/DER ECDSA. */
export function derToRawSignature(der: Uint8Array, size = 32): Uint8Array | null {
  if (der[0] !== 0x30 || der.length < 8) return null;
  let offset = 1;
  const sequenceLength = der[offset++];
  if (sequenceLength === undefined) return null;
  if ((sequenceLength & 0x80) !== 0) {
    const lengthBytes = sequenceLength & 0x7f;
    if (lengthBytes === 0 || lengthBytes > 2 || offset + lengthBytes >= der.length) return null;
    offset += lengthBytes;
  }
  const readInteger = (): Uint8Array | null => {
    if (der[offset++] !== 0x02) return null;
    const length = der[offset++];
    if (length === undefined || length === 0 || offset + length > der.length) return null;
    let value = der.slice(offset, offset + length);
    offset += length;
    while (value.length > size && value[0] === 0) value = value.slice(1);
    if (value.length > size) return null;
    const output = new Uint8Array(size);
    output.set(value, size - value.length);
    return output;
  };
  const r = readInteger();
  const s = readInteger();
  if (!r || !s) return null;
  const raw = new Uint8Array(size * 2);
  raw.set(r, 0);
  raw.set(s, size);
  return raw;
}

export async function verifyAdMobRewardSignature(
  url: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const parts = adMobSignedParts(url);
  if (!parts) return false;
  try {
    const response = await fetchImpl(VERIFIER_KEYS_URL);
    if (!response.ok) return false;
    const payload = (await response.json()) as { keys?: { keyId?: number; base64?: string }[] };
    const publicKey = payload.keys?.find((key) => String(key.keyId) === parts.keyId)?.base64;
    if (!publicKey) return false;
    const key = await crypto.subtle.importKey(
      "spki",
      decodeBase64(publicKey).buffer as ArrayBuffer,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    );
    const signature = derToRawSignature(decodeBase64(parts.signature));
    if (!signature) return false;
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      signature.buffer as ArrayBuffer,
      textEncoder.encode(parts.content),
    );
  } catch {
    return false;
  }
}
