export const VIDEO_BITRATE = 1800000;
export function compressedDimensions(width: number, height: number) {
  const scale = Math.min(1, 720 / Math.min(width, height), 1280 / Math.max(width, height));
  return { width: Math.max(2, Math.floor(width * scale / 2) * 2), height: Math.max(2, Math.floor(height * scale / 2) * 2) };
}
/** Uses the phone's codecs; never sends the original file after a compression failure. */
export async function compressVideo(file: File, onProgress: (percent: number) => void): Promise<File> {
  const { Input, BlobSource, ALL_FORMATS, Output, BufferTarget, Mp4OutputFormat, Conversion } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) throw new Error("This video could not be read. Please choose another video.");
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
    const conversion = await Conversion.init({
      input, output, tracks: "primary", copy: false,
      video: { ...compressedDimensions(track.displayWidth, track.displayHeight), codec: "avc", bitrate: VIDEO_BITRATE, frameRate: 30, keyFrameInterval: 2, forceTranscode: true },
      audio: { codec: "aac", bitrate: 96000 },
    });
    if (!conversion.isValid || conversion.discardedTracks.length) throw new Error("This device could not compress the video. Please try another video or update your app and Android System WebView.");
    conversion.onProgress = progress => onProgress(Math.round(progress * 100));
    await conversion.execute();
    const buffer = output.target.buffer;
    if (!buffer) throw new Error("The video could not be compressed. Please try again.");
    return new File([buffer], file.name.replace(/\.[^.]+$/, "") + ".mp4", { type: "video/mp4" });
  } finally { input.dispose(); }
}