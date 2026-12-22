package com.kingmustard.twerp;

/**
 * Two listeners that vote. One knows "Hey Twerp" (and is never retrained). The other knows anything ending in "Twerp",
 * near or shouted from far away, but can't tell "hey" from "okay". No Android classes, so it can be tested on a PC.
 */
final class Ears {
    static final int NO = 0, HEY = 1, OTHER = 2;
    private static final int KEEP = 6; // about half a second: the two don't peak at the same instant
    private final Wake hey, any;
    private final float[] h = new float[KEEP], a = new float[KEEP];
    private int at;
    float heyScore, anyScore;

    Ears(Wake hey, Wake any) { this.hey = hey; this.any = any; reset(); }

    void reset() { hey.reset(); any.reset(); java.util.Arrays.fill(h, -99); java.util.Arrays.fill(a, -99); at = 0; }

    /**
     * sure: "Hey Twerp" alone is enough. far and weak: the other listener is confident and "Hey Twerp" at least plausible.
     * loose: "Okay Twerp" or just "Twerp"; NaN while he sleeps, when only "Hey Twerp" counts.
     */
    int feed(short[] s, int n, float sure, float far, float weak, float loose) {
        h[at] = hey.feed(s, n); a[at] = any.feed(s, n); at = (at + 1) % KEEP;
        heyScore = anyScore = -99;
        for (int i = 0; i < KEEP; i++) { heyScore = Math.max(heyScore, h[i]); anyScore = Math.max(anyScore, a[i]); }
        if (heyScore > sure || (anyScore > far && heyScore > weak)) return HEY;
        return anyScore > loose ? OTHER : NO; // never true against NaN
    }
}
