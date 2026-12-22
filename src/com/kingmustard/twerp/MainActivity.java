package com.kingmustard.twerp;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Iterator;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends Activity {
    private static final String TAG = "Twerp", HOME = "file:///android_asset/index.html";
    private FrameLayout root;
    private WebView face, dash;
    private TextView close;
    private SharedPreferences prefs;
    private AudioManager audio;
    private Mic mic;
    private final ExecutorService net = Executors.newFixedThreadPool(3);
    private volatile boolean ready;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = getSharedPreferences("twerp", MODE_PRIVATE);
        audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD
                | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        setContentView(root);
        mic = new Mic(loadWake(), new Mic.Sink() {
            @Override public void chunk(String b64, float level, float raw) { js("onMic('" + b64 + "'," + level + "," + raw + ")"); }
            @Override public void woke(final String how) {
                Log.i(TAG, "heard his name: " + how);
                runOnUiThread(new Runnable() { @Override public void run() { closeDash(); } });
                js("onWake()");
            }
            @Override public void failed(String why) { Log.w(TAG, "mic: " + why); js("onMicError(" + JSONObject.quote(why) + ")"); }
        });
        importConfig();
        makeFace();
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1);
    }

    private Ears loadWake() {
        try { return new Ears(new Wake(getAssets().open("heytwerp.bin")), new Wake(getAssets().open("twerp.bin"))); }
        catch (IOException e) { Log.e(TAG, "wake word model: " + e.getMessage()); return null; }
    }

    private void makeFace() {
        ready = false;
        face = new WebView(this);
        face.setBackgroundColor(Color.BLACK);
        face.setOverScrollMode(View.OVER_SCROLL_NEVER);
        face.setVerticalScrollBarEnabled(false);
        face.setHorizontalScrollBarEnabled(false);
        WebSettings s = face.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        face.addJavascriptInterface(new Bridge(), "Native");
        face.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        face.setWebViewClient(new WebViewClient() {
            // This page can reach the token and the microphone, so nothing else may load in it.
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !HOME.equals(url); }
            @Override public void onPageFinished(WebView v, String url) { ready = true; }
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
                // Out of memory on a 1 GB device: start again rather than sit on a dead screen.
                Log.w(TAG, "face renderer went away; restarting it");
                mic.close();
                closeDash();
                root.removeAllViews();
                v.destroy();
                makeFace();
                return true;
            }
        });
        root.addView(face, 0, new FrameLayout.LayoutParams(-1, -1));
        face.loadUrl(HOME);
    }

    /** setup-twerp.sh writes files/config.json with the Home Assistant address and token; take it in and delete it. */
    private boolean importConfig() {
        File f = new File(getFilesDir(), "config.json");
        if (!f.exists()) return false;
        try {
            InputStream in = new FileInputStream(f);
            JSONObject add = new JSONObject(new String(readAll(in), "UTF-8"));
            JSONObject cfg = new JSONObject(prefs.getString("cfg", "{}"));
            for (Iterator<String> it = add.keys(); it.hasNext(); ) { String k = it.next(); cfg.put(k, add.get(k)); }
            prefs.edit().putString("cfg", cfg.toString()).apply();
            return true;
        } catch (IOException | JSONException e) {
            Log.e(TAG, "config.json could not be read: " + e.getMessage());
            return false;
        } finally {
            f.delete();
        }
    }

    private static byte[] readAll(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            for (int n; (n = in.read(buf)) > 0; ) {
                o.write(buf, 0, n);
                if (o.size() > 12 * 1024 * 1024) throw new IOException("too big");
            }
            return o.toByteArray();
        } finally { in.close(); }
    }

    private void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() {
            if (ready && face != null) face.evaluateJavascript(code, null);
        } });
    }

    private JSONObject cfg() {
        try { return new JSONObject(prefs.getString("cfg", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }

    private static boolean sameHost(String a, String b) {
        Uri x = Uri.parse(a), y = Uri.parse(b);
        return x.getHost() != null && x.getHost().equalsIgnoreCase(y.getHost())
                && String.valueOf(x.getScheme()).equalsIgnoreCase(String.valueOf(y.getScheme())) && x.getPort() == y.getPort();
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (importConfig()) { closeDash(); ready = false; face.reload(); }
        else if (dash != null) closeDash();
    }

    @Override public void onRequestPermissionsResult(int c, String[] p, int[] r) { js("onMicPermission&&onMicPermission()"); }

    @Override protected void onResume() { super.onResume(); immersive(); js("onVisible(true)"); }
    @Override protected void onPause() { mic.close(); js("onVisible(false)"); super.onPause(); }
    @Override protected void onDestroy() { mic.close(); net.shutdownNow(); super.onDestroy(); }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }
    @Override public void onBackPressed() { if (dash != null) closeDash(); else js("onBack()"); }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    // ---- the Home Assistant dashboard, in its own web view that cannot reach Twerp's bridge
    private void openDash(String path) {
        closeDash();
        final String base = cfg().optString("url").replaceAll("/+$", "");
        if (base.isEmpty()) return;
        dash = new WebView(this);
        dash.setBackgroundColor(Color.BLACK);
        WebSettings s = dash.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        dash.addJavascriptInterface(new HassAuth(dash, base), "externalApp");
        dash.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !sameHost(url, base); }
            @Override public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) { closeDash(); return true; }
        });
        dash.setWebChromeClient(new WebChromeClient());
        root.addView(dash, new FrameLayout.LayoutParams(-1, -1));
        close = new TextView(this);
        close.setText("\u2715");
        close.setTextColor(Color.WHITE);
        close.setTextSize(20);
        close.setGravity(Gravity.CENTER);
        close.setContentDescription("Back to Twerp");
        android.graphics.drawable.GradientDrawable bg = new android.graphics.drawable.GradientDrawable();
        bg.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        bg.setColor(0xCC111318);
        close.setBackground(bg);
        int d = Math.round(52 * getResources().getDisplayMetrics().density);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(d, d, Gravity.BOTTOM | Gravity.END);
        lp.setMargins(0, 0, d / 4, d / 4);
        close.setOnClickListener(new View.OnClickListener() { @Override public void onClick(View v) { closeDash(); } });
        root.addView(close, lp);
        String p = path == null || path.isEmpty() ? "/" : (path.startsWith("/") ? path : "/" + path);
        dash.loadUrl(base + p + (p.contains("?") ? "&" : "?") + "external_auth=1");
        js("onDash(true)");
    }

    private void closeDash() {
        if (dash == null) return;
        root.removeView(dash);
        root.removeView(close);
        dash.destroy();
        dash = null;
        js("onDash(false)");
    }

    /** What Home Assistant's own Android app does to sign its web page in: the page asks, the app hands over the token. */
    private final class HassAuth {
        private final WebView view; private final String base;
        HassAuth(WebView v, String b) { view = v; base = b; }
        @JavascriptInterface public void getExternalAuth(String payload) { answer("externalAuthSetToken", true); }
        @JavascriptInterface public void revokeExternalAuth(String payload) { answer("externalAuthRevokeToken", false); }
        private void answer(final String cb, final boolean token) {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (dash != view || view.getUrl() == null || !sameHost(view.getUrl(), base)) return;
                try {
                    JSONObject o = new JSONObject();
                    if (token) { o.put("access_token", cfg().optString("token")); o.put("expires_in", 86400); }
                    view.evaluateJavascript("window." + cb + "&&window." + cb + "(true," + o + ")", null);
                } catch (JSONException ignored) { }
            } });
        }
    }

    // ---- what the face can ask Android for
    private final class Bridge {
        @JavascriptInterface public String getConfig() { return prefs.getString("cfg", "{}"); }
        @JavascriptInterface public void setConfig(String json) { prefs.edit().putString("cfg", json).apply(); }

        @JavascriptInterface public boolean startMic(float gain) {
            if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(new Runnable() { @Override public void run() {
                    requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 1);
                } });
                return false;
            }
            mic.start(gain);
            return true;
        }
        @JavascriptInterface public void stopMic() { mic.stop(); }
        /** See Ears.feed. A loose of 99 or more leaves only "Hey Twerp". */
        @JavascriptInterface public void setWake(boolean on, float sure, float far, float weak, float loose) {
            boolean ok = on && checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
            mic.listenFor(ok ? new float[]{sure, far, weak, loose >= 99 ? Float.NaN : loose} : null);
        }
        @JavascriptInterface public void pauseWake(boolean p) { mic.pause(p); }

        /** Fetches a spoken reply from Home Assistant, and only from there. */
        @JavascriptInterface public void fetch(final int id, final String url) {
            net.execute(new Runnable() { @Override public void run() {
                try {
                    if (!sameHost(url, cfg().optString("url"))) throw new IOException("wrong address");
                    give(id, get(url));
                } catch (IOException e) { fail(id, e); }
            } });
        }

        /** Asks one particular Home Assistant voice to say something, and hands the audio back. */
        @JavascriptInterface public void speak(final int id, final String engine, final String text, final String voice) {
            net.execute(new Runnable() { @Override public void run() {
                HttpURLConnection c = null;
                try {
                    String base = cfg().optString("url").replaceAll("/+$", "");
                    c = open(base + "/api/tts_get_url");
                    c.setRequestMethod("POST");
                    c.setDoOutput(true);
                    c.setRequestProperty("Authorization", "Bearer " + cfg().optString("token"));
                    c.setRequestProperty("Content-Type", "application/json");
                    JSONObject ask = new JSONObject().put("engine_id", engine).put("message", text);
                    if (!voice.isEmpty()) ask.put("options", new JSONObject().put("voice", voice));
                    byte[] body = ask.toString().getBytes("UTF-8");
                    c.setFixedLengthStreamingMode(body.length);
                    c.getOutputStream().write(body);
                    if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                    give(id, get(base + new JSONObject(new String(readAll(c.getInputStream()), "UTF-8")).getString("path")));
                } catch (IOException | JSONException e) { fail(id, e);
                } finally { if (c != null) c.disconnect(); }
            } });
        }
        private HttpURLConnection open(String url) throws IOException {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(5000);
            c.setReadTimeout(150000); // a new Piper voice downloads on first use
            return c;
        }
        private byte[] get(String url) throws IOException {
            HttpURLConnection c = open(url);
            try {
                if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
                return readAll(c.getInputStream());
            } finally { c.disconnect(); }
        }
        private void give(int id, byte[] d) { js("onFetch(" + id + ",'" + Base64.encodeToString(d, Base64.NO_WRAP) + "')"); }
        private void fail(int id, Exception e) {
            Log.w(TAG, "voice: " + e.getMessage());
            js("onFetch(" + id + ",null," + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
        }

        @JavascriptInterface public void setBrightness(final float v) {
            runOnUiThread(new Runnable() { @Override public void run() {
                WindowManager.LayoutParams p = getWindow().getAttributes();
                p.screenBrightness = Math.max(0.01f, Math.min(1f, v));
                getWindow().setAttributes(p);
            } });
        }
        @JavascriptInterface public void setVolume(float v) {
            int max = audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
            audio.setStreamVolume(AudioManager.STREAM_MUSIC, Math.round(Math.max(0f, Math.min(1f, v)) * max), 0);
        }
        @JavascriptInterface public float getVolume() {
            return audio.getStreamVolume(AudioManager.STREAM_MUSIC) / (float) audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
        }
        @JavascriptInterface public void openDashboard(final String path) {
            runOnUiThread(new Runnable() { @Override public void run() { openDash(path); } });
        }
        @JavascriptInterface public void openAndroidSettings() {
            startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        }
        /** Lineage's own home screen, for when you want plain Android back. */
        @JavascriptInterface public void openLauncher() {
            Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            for (ResolveInfo r : getPackageManager().queryIntentActivities(home, 0)) {
                if (r.activityInfo.packageName.equals(getPackageName()) || r.activityInfo.packageName.equals("com.android.settings")) continue;
                startActivity(home.setClassName(r.activityInfo.packageName, r.activityInfo.name).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            }
            openAndroidSettings();
        }
    }
}
