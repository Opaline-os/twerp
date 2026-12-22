package com.kingmustard.twerp;

import java.io.DataInputStream;
import java.io.IOException;
import java.io.InputStream;

/**
 * Listens for "Hey Twerp" on the device. A small neural net looks at the last 1.28 seconds, 12.5 times a second.
 * Plain Java with no Android classes, so it can be tested on a PC against the trainer (kws/ in the source).
 */
final class Wake {
    private static final int N = 512, HOP = 160, M = 40, T = 128, STEP = 8;
    private final int C, K, D;
    private final float[] conv, convB, out;
    private final float[][] dw, pw, pb;
    private final float outB;
    private final int[] lo = new int[M], hi = new int[M];
    private final float[][] bank = new float[M][];
    private final float[] win = new float[N], cos = new float[N / 2], sin = new float[N / 2];
    private final float[] pcm = new float[N], re = new float[N], im = new float[N];
    private final float[] mel = new float[M * T];   // ring of frames
    private int have, frame, since;
    private float before = -99;
    private final float[] x = new float[M * T];
    private final float[] a, b, h;

    Wake(InputStream in) throws IOException {
        DataInputStream d = new DataInputStream(new java.io.BufferedInputStream(in));
        try {
            if (d.readInt() != 0x54574b31) throw new IOException("not a wake word model");
            C = d.readInt(); K = d.readInt(); D = d.readInt();
            conv = read(d, C * M * 5); convB = read(d, C);
            dw = new float[D][]; pw = new float[D][]; pb = new float[D][];
            for (int i = 0; i < D; i++) { dw[i] = read(d, C * K); pw[i] = read(d, C * C); pb[i] = read(d, C); }
            out = read(d, 2 * C); outB = d.readFloat();
        } finally { d.close(); }
        a = new float[C * T / 2]; b = new float[C * T / 2]; h = new float[C * T / 2];
        for (int i = 0; i < N; i++) win[i] = (float) (.5 - .5 * Math.cos(2 * Math.PI * i / N));
        for (int i = 0; i < N / 2; i++) { cos[i] = (float) Math.cos(2 * Math.PI * i / N); sin[i] = (float) -Math.sin(2 * Math.PI * i / N); }
        double m0 = m(90), m1 = m(7600); double[] p = new double[M + 2];
        for (int i = 0; i < M + 2; i++) p[i] = 700 * (Math.pow(10, (m0 + (m1 - m0) * i / (M + 1)) / 2595) - 1);
        for (int i = 0; i < M; i++) {
            float[] w = new float[N / 2 + 1]; double sum = 0; lo[i] = N; hi[i] = 0;
            for (int k = 0; k <= N / 2; k++) {
                double f = k * 16000.0 / N, v = Math.max(0, Math.min((f - p[i]) / (p[i + 1] - p[i]), (p[i + 2] - f) / (p[i + 2] - p[i + 1])));
                w[k] = (float) v; sum += v; if (v > 0) { lo[i] = Math.min(lo[i], k); hi[i] = k + 1; }
            }
            for (int k = 0; k <= N / 2; k++) w[k] /= (float) Math.max(sum, 1e-6);
            bank[i] = w;
        }
    }
    private static double m(double f) { return 2595 * Math.log10(1 + f / 700); }
    private static float[] read(DataInputStream d, int n) throws IOException { float[] f = new float[n]; for (int i = 0; i < n; i++) f[i] = d.readFloat(); return f; }

    void reset() { have = 0; frame = 0; since = 0; before = -99; }

    /** Feeds 16 kHz audio. Returns the highest agreed score in it (two windows in a row must agree), or -99. */
    float feed(short[] s, int n) {
        float best = -99;
        for (int i = 0; i < n; i++) {
            pcm[have++] = s[i] / 32768f;
            if (have < N) continue;
            spectrum();
            System.arraycopy(pcm, HOP, pcm, 0, N - HOP);
            have = N - HOP;
            frame++;
            if (frame >= T && ++since >= STEP) {
                since = 0;
                float v = score();
                best = Math.max(best, Math.min(v, before));
                before = v;
            }
        }
        return best;
    }

    private void spectrum() {
        for (int i = 0, j = 0; i < N; i++) { // bit reversal
            re[j] = pcm[i] * win[i]; im[j] = 0;
            int bit = N >> 1; for (; bit > 0 && (j & bit) != 0; bit >>= 1) j ^= bit; j |= bit;
        }
        for (int len = 2; len <= N; len <<= 1) for (int i = 0, st = N / len; i < N; i += len) for (int k = 0; k < len / 2; k++) {
            int p = i + k, q = p + len / 2; float wr = cos[k * st], wi = sin[k * st], tr = re[q] * wr - im[q] * wi, ti = re[q] * wi + im[q] * wr;
            re[q] = re[p] - tr; im[q] = im[p] - ti; re[p] += tr; im[p] += ti;
        }
        int at = frame % T;
        for (int i = 0; i < M; i++) { double e = 0; float[] w = bank[i]; for (int k = lo[i]; k < hi[i]; k++) e += w[k] * (re[k] * re[k] + im[k] * im[k]); mel[i * T + at] = (float) Math.log(e + 1e-7); }
    }

    private float score() {
        float top = -1e9f; for (float v : mel) if (v > top) top = v; top -= 11;
        double mean = 0; int first = frame % T;
        for (int i = 0; i < M; i++) for (int t = 0; t < T; t++) { float v = Math.max(top, mel[i * T + (first + t) % T]); x[i * T + t] = v; mean += v; }
        float mu = (float) (mean / (M * T)); for (int i = 0; i < x.length; i++) x[i] = (x[i] - mu) / 2.5f;
        int L = T / 2;
        for (int c = 0; c < C; c++) {
            java.util.Arrays.fill(a, c * L, c * L + L, convB[c]);
            for (int i = 0; i < M; i++) for (int k = 0; k < 5; k++) {
                float w = conv[(c * M + i) * 5 + k]; int off = k - 2;
                for (int t = 0; t < L; t++) { int q = 2 * t + off; if (q >= 0 && q < T) a[c * L + t] += w * x[i * T + q]; }
            }
            for (int t = c * L; t < c * L + L; t++) if (a[t] < 0) a[t] = 0;
        }
        for (int n = 0; n < D; n++) {
            float[] dn = dw[n], pn = pw[n];
            for (int c = 0; c < C; c++) for (int t = 0; t < L; t++) { float v = 0; int s = t - K / 2, k0 = Math.max(0, -s), k1 = Math.min(K, L - s); for (int k = k0; k < k1; k++) v += dn[c * K + k] * a[c * L + s + k]; b[c * L + t] = v; }
            for (int c = 0; c < C; c++) { int o = c * L; java.util.Arrays.fill(h, o, o + L, pb[n][c]); for (int j = 0; j < C; j++) { float w = pn[c * C + j]; int r = j * L; for (int t = 0; t < L; t++) h[o + t] += w * b[r + t]; } }
            for (int i = 0; i < C * L; i++) if (h[i] > 0) a[i] += h[i];
            if (n == 1) { for (int c = 0; c < C; c++) for (int t = 0; t < L / 2; t++) a[c * (L / 2) + t] = Math.max(a[c * L + 2 * t], a[c * L + 2 * t + 1]); L /= 2; }
        }
        float y = outB;
        for (int c = 0; c < C; c++) { float s = 0, g = -1e9f; for (int t = 0; t < L; t++) { float v = a[c * L + t]; s += v; if (v > g) g = v; } y += out[c] * s / L + out[C + c] * g; }
        return y;
    }
}
