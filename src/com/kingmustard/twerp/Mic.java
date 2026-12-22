package com.kingmustard.twerp;

import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.util.Base64;

import java.util.ArrayDeque;

/**
 * One 16 kHz recording that stays open while it is needed, in one of two states: waiting for "Hey Twerp", where
 * nothing leaves this class, or streaming a question. Keeping it open means no gap after his name.
 */
final class Mic {
    interface Sink { void chunk(String base64, float level, float raw); void woke(String how); void failed(String why); }

    private static final int RATE = 16000, N = 1024, WAIT = 0, HELD = 1, STREAM = 2;
    private final Sink sink;
    private final Ears wake; // null when the models could not be read
    private volatile Thread worker;
    private volatile int state = WAIT;
    private volatile boolean paused;
    private volatile float maxGain = 16;
    private volatile float[] limits; // null: the wake word is off

    Mic(Ears wake, Sink sink) { this.wake = wake; this.sink = sink; }

    /** sure, far, weak, loose as in Ears.feed; null turns the wake word off. */
    synchronized void listenFor(float[] l) { limits = wake == null ? null : l; settle(); }
    /** Ignore his name for now, for instance while he is the one talking. */
    void pause(boolean p) { paused = p; }

    synchronized void start(float gain) { maxGain = gain; state = STREAM; run(); }
    synchronized void stop() { state = WAIT; settle(); }
    synchronized void close() { limits = null; state = WAIT; worker = null; }

    private void settle() { if (state == WAIT) { if (limits == null) worker = null; else run(); } }
    private void run() {
        if (worker != null) return;
        final Thread t = new Thread("twerp-mic") { @Override public void run() { record(this); } };
        worker = t;
        t.start();
    }
    private synchronized boolean hold() { if (state != WAIT) return false; state = HELD; return true; }

    private void record(Thread me) {
        AudioRecord rec = null;
        try {
            int size = Math.max(AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT), N * 16);
            // The previous recording may take a moment to let go of the microphone.
            for (int tries = 0; tries < 6 && worker == me; tries++) {
                rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, size);
                if (rec.getState() == AudioRecord.STATE_INITIALIZED) break;
                rec.release();
                rec = null;
                Thread.sleep(150);
            }
            if (worker != me) return;
            if (rec == null) throw new Exception("microphone is busy");
            rec.startRecording();
            short[] in = new short[N];
            byte[] out = new byte[N * 2];
            Gain g = new Gain(maxGain);
            ArrayDeque<short[]> recent = new ArrayDeque<short[]>();
            int was = -1, held = 0, rest = 0;
            while (worker == me) {
                int n = 0;
                while (n < N && worker == me) {
                    int r = rec.read(in, n, N - n);
                    if (r <= 0) throw new Exception("microphone stopped (" + r + ")");
                    n += r;
                }
                if (worker != me) break;
                int now = state;
                if (now != was) {
                    if (now == WAIT) { if (wake != null) wake.reset(); recent.clear(); }
                    if (now == STREAM) { g = new Gain(maxGain); while (!recent.isEmpty()) send(recent.poll(), out, g); }
                    was = now;
                    held = 0;
                }
                if (now == STREAM) { send(in, out, g); continue; }
                recent.add(in.clone());
                if (now == WAIT) {
                    while (recent.size() > 3) recent.poll(); // the last fifth of a second, in case you didn't pause after his name
                    float[] l = limits;
                    int heard = wake == null || l == null ? Ears.NO : wake.feed(in, N, l[0], l[1], l[2], l[3]);
                    if (rest > 0) rest--;
                    if (heard != Ears.NO && !paused && rest == 0 && hold()) {
                        String how = (heard == Ears.HEY ? "hey" : "other") + " " + wake.heyScore + " " + wake.anyScore;
                        was = HELD; held = 0; rest = 16; wake.reset(); sink.woke(how);
                    }
                } else if (++held > 40) { recent.clear(); stop(); } // nobody came for it
            }
        } catch (Exception e) {
            if (worker == me) { synchronized (this) { worker = null; state = WAIT; } sink.failed(String.valueOf(e.getMessage())); }
        } finally {
            if (rec != null) {
                try { rec.stop(); } catch (IllegalStateException ignored) { }
                rec.release();
            }
        }
    }

    private void send(short[] in, byte[] out, Gain g) {
        float level = g.process(in, out);
        sink.chunk(Base64.encodeToString(out, Base64.NO_WRAP), level, g.raw);
    }
}
