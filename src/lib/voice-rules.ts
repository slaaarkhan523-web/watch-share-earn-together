export const VOICE_MAX_SECONDS = 300;
export const VOICE_MAX_BYTES = 4 * 1024 * 1024;
export const VOICE_PERMISSION_ERROR = "Microphone permission is needed to send voice messages";
export type VoiceDraft = { id: string; blob: Blob; duration: number };
export function voiceTime(seconds: number): string {
  const n = Math.max(0, Math.floor(seconds));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, "0")}`;
}
export function voiceError(bytes: number, duration: number): string | null {
  if (!Number.isFinite(duration) || duration <= 0 || duration > VOICE_MAX_SECONDS) return "Voice messages must be between 1 second and 5 minutes.";
  if (bytes <= 0 || bytes > VOICE_MAX_BYTES) return "This recording is too large or empty. Please record again.";
  return null;
}
export function nextVoiceSpeed(speed: number): number { return speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; }
export function seekVoice(fraction: number, duration: number): number { return Math.max(0, Math.min(1, fraction)) * Math.max(0, duration); }

/** A compact envelope from decoded audio, not fabricated activity bars. */
export function voiceWaveform(samples: Float32Array, count = 24): number[] {
  const values = Array.from({ length: count }, (_, i) => {
    const start = Math.floor(i * samples.length / count), end = Math.floor((i + 1) * samples.length / count);
    let peak = 0;
    for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 1000))) peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    return peak;
  });
  const top = Math.max(...values, 0.001);
  return values.map(v => Math.max(0.2, v / top));
}
