package com.kingmustard.twerp;

/** Turns quiet samples up toward a target loudness without clipping. No Android classes, so it can be tested on a PC. */
final class Gain {
    private final float max;
    private float gain, dc, env;
    /** Loudness before any gain, for telling talking from quiet. */
    float raw;

    Gain(float max) { this.max = Math.max(1f, max); this.gain = Math.min(4f, this.max); }

    /** Writes little-endian PCM to out and returns a 0..1 loudness for the eyes. */
    float process(short[] in, byte[] out) {
        float peak = 1f;
        for (short s : in) {
            dc += (s - dc) * 0.002f;
            float a = Math.abs(s - dc);
            if (a > peak) peak = a;
        }
        env = Math.max(peak, env * 0.93f);
        float want = Math.min(max, Math.max(1f, 15000f / env));
        // Silence should not pump the gain to the ceiling right before you talk.
        if (env < 25f) want = Math.min(want, gain);
        float target = want < gain ? want : gain + (want - gain) * 0.25f;
        double sum = 0, rawSum = 0;
        for (int i = 0; i < in.length; i++) {
            float k = gain + (target - gain) * i / in.length;
            float x = in[i] - dc;
            rawSum += x * x;
            float v = x * k / 32768f;
            if (v > 0.8f) v = 0.8f + 0.2f * (float) Math.tanh((v - 0.8f) / 0.2f);
            else if (v < -0.8f) v = -0.8f + 0.2f * (float) Math.tanh((v + 0.8f) / 0.2f);
            int s = Math.round(v * 32767f);
            out[i * 2] = (byte) s;
            out[i * 2 + 1] = (byte) (s >> 8);
            sum += v * v;
        }
        gain = target;
        raw = (float) Math.sqrt(rawSum / in.length);
        return (float) Math.min(1.0, Math.sqrt(sum / in.length) * 4.0);
    }
}
