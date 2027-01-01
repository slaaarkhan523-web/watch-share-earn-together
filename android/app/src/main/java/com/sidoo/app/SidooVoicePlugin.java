package com.sidoo.app;

import android.Manifest;
import android.media.MediaRecorder;
import android.os.SystemClock;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.PermissionState;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.ByteArrayOutputStream;

@CapacitorPlugin(name = "SidooVoice", permissions = { @Permission(alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }) })
public class SidooVoicePlugin extends Plugin {
    private MediaRecorder recorder;
    private File recording;
    private long started;
    private double stoppedDuration;
    private String stopError;

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphoneResult");
        } else begin(call);
    }

    @PermissionCallback
    private void microphoneResult(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            call.reject("Microphone permission is needed to send voice messages");
        } else begin(call);
    }

    private void begin(PluginCall call) {
        if (recorder != null || recording != null) { call.reject("Finish the current recording first"); return; }
        try {
            recording = File.createTempFile("sidoo-voice-", ".m4a", getContext().getCacheDir());
            recorder = new MediaRecorder();
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            recorder.setAudioChannels(1);
            recorder.setAudioSamplingRate(22050);
            recorder.setAudioEncodingBitRate(32000);
            recorder.setMaxDuration(300000);
            recorder.setOutputFile(recording.getAbsolutePath());
            recorder.setOnInfoListener((mr, what, extra) -> {
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) stopRecorder();
            });
            recorder.prepare(); recorder.start(); started = SystemClock.elapsedRealtime();
            stopError = null; stoppedDuration = 0; call.resolve();
        } catch (Exception e) { dispose(); call.reject("Could not start microphone recording: " + e.getMessage()); }
    }

    private synchronized void stopRecorder() {
        if (recorder == null) return;
        stoppedDuration = Math.min(300, (SystemClock.elapsedRealtime() - started) / 1000.0);
        try { recorder.stop(); } catch (Exception e) { stopError = "Recording is too short. Please try again."; }
        recorder.release(); recorder = null;
    }

    @PluginMethod
    public void stop(PluginCall call) {
        stopRecorder();
        if (recording == null || stopError != null) { String error = stopError; dispose(); call.reject(error == null ? "No recording is available" : error); return; }
        try (FileInputStream input = new FileInputStream(recording); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buf = new byte[8192]; int size;
            while ((size = input.read(buf)) != -1) {
                output.write(buf, 0, size);
                if (output.size() > 4194304) throw new Exception("Recording is too large");
            }
            JSObject result = new JSObject(); result.put("base64", Base64.encodeToString(output.toByteArray(), Base64.NO_WRAP));
            result.put("duration", stoppedDuration); call.resolve(result); dispose();
        } catch (Exception e) { call.reject("Recording could not be read: " + e.getMessage()); }
    }

    @PluginMethod
    public void cancel(PluginCall call) { dispose(); call.resolve(); }

    private synchronized void dispose() {
        stopRecorder();
        if (recording != null) recording.delete();
        recording = null;
    }

    @Override protected void handleOnPause() { stopRecorder(); }
    @Override protected void handleOnDestroy() { dispose(); }
}
