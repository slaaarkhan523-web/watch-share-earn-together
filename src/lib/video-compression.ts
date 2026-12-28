export const VIDEO_BITRATE = 1800000;
export function compressedDimensions(width: number, height: number) {
  const scale = Math.min(1, 720 / Math.min(width, height), 1280 / Math.max(width, height));
  return { width: Math.max(2, Math.floor(width * scale / 2) * 2), height: Math.max(2, Math.floor(height * scale / 2) * 2) };
}
/** Uses the phone's codecs; never sends the original file after a compression failure. */
export async function compressVideo(file: File, onProgress: (percent: number) => void): Promise<File> {
  const { Input, BlobSource, ALL_FORMATS, Output, BufferTarget, Mp4OutputFormat, WebMOutputFormat, Conversion, canEncodeVideo, canEncodeAudio } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("This video could not be read. Please choose another video.");
    const dimensions = compressedDimensions(track.displayWidth, track.displayHeight);
    const mp4 = await canEncodeVideo("avc", { ...dimensions, bitrate: VIDEO_BITRATE }) && await canEncodeAudio("aac");
    const output = new Output({ format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input, output, tracks: "primary", copy: false,
      video: { ...dimensions, fit: "contain", codec: mp4 ? "avc" : "vp9", bitrate: VIDEO_BITRATE, frameRate: 30, keyFrameInterval: 2, forceTranscode: true },
      audio: { codec: mp4 ? "aac" : "opus", bitrate: 96000 },
    });
    if (!conversion.isValid || conversion.discardedTracks.length) throw new Error("This device could not compress the video. Please try another video or update your app and Android System WebView.");
    conversion.onProgress = progress => onProgress(Math.round(progress * 100));
    await conversion.execute();
    const buffer = output.target.buffer;
    if (!buffer) throw new Error("The video could not be compressed. Please try again.");
    return new File([buffer], file.name.replace(/\.[^.]+$/, "") + (mp4 ? ".mp4" : ".webm"), { type: mp4 ? "video/mp4" : "video/webm" });
  } finally { input.dispose(); }
}