import { expect, it } from "vitest";
import { nextVoiceSpeed, seekVoice, voiceError, voiceTime, VOICE_MAX_BYTES, voiceWaveform } from "@/lib/voice-rules";
it("allows at most five minutes of small audio", () => {
  expect(voiceError(1000, 300)).toBeNull(); expect(voiceError(1000, 301)).toContain("5 minutes");
  expect(voiceError(0, 10)).not.toBeNull(); expect(voiceError(VOICE_MAX_BYTES + 1, 10)).not.toBeNull();
  expect(voiceError(1000, NaN)).not.toBeNull();
});
it("formats elapsed time and cycles the three speeds", () => {
  expect(voiceTime(15)).toBe("0:15"); expect(voiceTime(300)).toBe("5:00");
  expect(nextVoiceSpeed(1)).toBe(1.5); expect(nextVoiceSpeed(1.5)).toBe(2); expect(nextVoiceSpeed(2)).toBe(1);
});
it("seeks both directions and clamps to the recording", () => {
  expect(seekVoice(.8, 100)).toBe(80); expect(seekVoice(.2, 100)).toBe(20);
  expect(seekVoice(-1, 100)).toBe(0); expect(seekVoice(3, 100)).toBe(100);
});

it("builds waveform bars from the actual recording amplitude", () => {
  expect(voiceWaveform(new Float32Array([0, 0, 1, 1]), 2)).toEqual([.2, 1]);
  expect(voiceWaveform(new Float32Array([0, 0, 0, 0]), 2)).toEqual([.2, .2]);
});
