package com.raptee.tv.playlist;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.EditText;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.regex.Pattern;

public final class PlaylistActivity extends Activity {
    private static final Pattern VIDEO_ID = Pattern.compile("[A-Za-z0-9_-]{11}");
    private WebView web;
    private FrameLayout surface;
    private View fullscreenView;
    private WebChromeClient.CustomViewCallback fullscreenCallback;
    private String origin;
    private String pendingPlaylist;

    @Override
    protected void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        origin = "https://" + getPackageName();
        pendingPlaylist = getIntent().getStringExtra("playlist");
        surface = new FrameLayout(this);
        surface.setBackgroundColor(Color.rgb(13, 18, 22));
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(13, 18, 22));
        web.setKeepScreenOn(true);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme()) || !getPackageName().equals(url.getHost())) return null;
                String path = url.getPath();
                if ("/player.css".equals(path)) return asset("player.css", "text/css");
                if ("/player.js".equals(path)) return asset("player.js", "application/javascript");
                if (path != null && path.startsWith("/metadata/")) {
                    String video = path.substring("/metadata/".length());
                    if (VIDEO_ID.matcher(video).matches()) return videoMetadata(video);
                }
                return response("text/plain", "");
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                if (!request.isForMainFrame()) return false;
                Uri url = request.getUrl();
                if (!"https".equals(url.getScheme())) return true;
                if (getPackageName().equals(url.getHost()) && "/edit".equals(url.getPath())) {
                    promptForPlaylist(url.getQueryParameter("list"));
                } else if ("www.youtube.com".equals(url.getHost()) && "/playlist".equals(url.getPath())) {
                    openInYouTube(url);
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                loadPendingPlaylist();
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onShowCustomView(View view, CustomViewCallback callback) {
                if (fullscreenView != null) {
                    callback.onCustomViewHidden();
                    return;
                }
                fullscreenView = view;
                fullscreenCallback = callback;
                web.setVisibility(View.INVISIBLE);
                surface.addView(view, new FrameLayout.LayoutParams(-1, -1));
                view.requestFocus();
                hideSystemBars();
            }

            @Override
            public void onHideCustomView() {
                closeFullscreen();
            }
        });
        surface.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(surface);
        hideSystemBars();
        web.requestFocus();
        try (InputStream source = getAssets().open("index.html")) {
            web.loadDataWithBaseURL(origin + "/", new String(read(source), StandardCharsets.UTF_8),
                    "text/html", "UTF-8", origin + "/");
        } catch (IOException exception) {
            web.loadData("<p>Unable to load Playlist Loop.</p>", "text/html", "UTF-8");
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        pendingPlaylist = intent.getStringExtra("playlist");
        loadPendingPlaylist();
    }

    private void loadPendingPlaylist() {
        if (pendingPlaylist == null) return;
        String requested = pendingPlaylist;
        web.evaluateJavascript("window.playlistLoad && window.playlistLoad(" + JSONObject.quote(requested) + ")", result -> {
            if (requested.equals(pendingPlaylist) && ("true".equals(result) || "false".equals(result))) {
                pendingPlaylist = null;
            }
        });
    }

    private void promptForPlaylist(String current) {
        EditText field = new EditText(this);
        field.setHint("YouTube playlist URL");
        field.setSingleLine();
        field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        if (current != null && !current.isEmpty()) {
            field.setText("https://www.youtube.com/playlist?list=" + current);
            field.selectAll();
        }
        FrameLayout content = new FrameLayout(this);
        int inset = Math.round(24 * getResources().getDisplayMetrics().density);
        content.setPadding(inset, inset / 2, inset, 0);
        content.addView(field, new FrameLayout.LayoutParams(-1, -2));
        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("Open a playlist")
                .setView(content)
                .setPositiveButton("Open", null)
                .setNegativeButton("Cancel", null)
                .create();
        field.setOnEditorActionListener((view, action, event) -> {
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).performClick();
            return true;
        });
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(view ->
                web.evaluateJavascript("window.playlistLoad(" + JSONObject.quote(field.getText().toString()) + ")", result -> {
                    if ("true".equals(result)) dialog.dismiss();
                    else field.setError("Enter a YouTube playlist link.");
                })));
        dialog.show();
        field.requestFocus();
        dialog.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_ALWAYS_VISIBLE);
    }

    private void openInYouTube(Uri url) {
        Intent intent = new Intent(Intent.ACTION_VIEW, url);
        try {
            startActivity(intent.setPackage("com.google.android.youtube.tv"));
        } catch (ActivityNotFoundException missingApp) {
            try {
                startActivity(intent.setPackage(null));
            } catch (ActivityNotFoundException missingBrowser) {
                runScript("playlistNotice", JSONObject.quote("The YouTube app is unavailable on this TV."));
            }
        }
    }

    private void closeFullscreen() {
        if (fullscreenView == null) return;
        surface.removeView(fullscreenView);
        fullscreenView = null;
        WebChromeClient.CustomViewCallback callback = fullscreenCallback;
        fullscreenCallback = null;
        callback.onCustomViewHidden();
        web.setVisibility(View.VISIBLE);
        web.requestFocus();
        hideSystemBars();
    }

    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        if (fullscreenView != null) return super.dispatchKeyEvent(event);
        String key;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT: key = "ArrowLeft"; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: key = "ArrowRight"; break;
            case KeyEvent.KEYCODE_DPAD_UP: key = "ArrowUp"; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: key = "ArrowDown"; break;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_ENTER: key = "Enter"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: key = "MediaPlayPause"; break;
            case KeyEvent.KEYCODE_MEDIA_PLAY: key = "MediaPlay"; break;
            case KeyEvent.KEYCODE_MEDIA_PAUSE: key = "MediaPause"; break;
            case KeyEvent.KEYCODE_MEDIA_NEXT: key = "MediaTrackNext"; break;
            case KeyEvent.KEYCODE_MEDIA_PREVIOUS: key = "MediaTrackPrevious"; break;
            case KeyEvent.KEYCODE_VOLUME_DOWN: key = "AudioVolumeDown"; break;
            case KeyEvent.KEYCODE_VOLUME_UP: key = "AudioVolumeUp"; break;
            case KeyEvent.KEYCODE_VOLUME_MUTE: key = "AudioVolumeMute"; break;
            default: return super.dispatchKeyEvent(event);
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            runScript("playlistKey", JSONObject.quote(key) + "," + (event.getRepeatCount() > 0));
        }
        return true;
    }

    @Override
    public void onBackPressed() {
        if (fullscreenView != null) {
            closeFullscreen();
        } else {
            web.evaluateJavascript("window.playlistBack && window.playlistBack()", result -> {
                if (!"true".equals(result)) finish();
            });
        }
    }

    @Override
    protected void onPause() {
        runScript("playlistSetForeground", "false");
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        runScript("playlistSetForeground", "true");
    }

    @Override
    protected void onDestroy() {
        if (fullscreenView != null) closeFullscreen();
        surface.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    private void runScript(String method, String arguments) {
        web.evaluateJavascript("window." + method + " && window." + method + "(" + arguments + ")", null);
    }

    private WebResourceResponse asset(String file, String mime) {
        try {
            return new WebResourceResponse(mime, "UTF-8", getAssets().open(file));
        } catch (IOException exception) {
            return response(mime, "");
        }
    }

    private WebResourceResponse videoMetadata(String video) {
        Uri url = Uri.parse("https://www.youtube.com/oembed").buildUpon()
                .appendQueryParameter("url", "https://www.youtube.com/watch?v=" + video)
                .appendQueryParameter("format", "json").build();
        HttpURLConnection connection = null;
        try {
            connection = (HttpURLConnection) new URL(url.toString()).openConnection();
            connection.setConnectTimeout(4500);
            connection.setReadTimeout(4500);
            connection.setInstanceFollowRedirects(false);
            if (connection.getResponseCode() == 200) {
                try (InputStream source = connection.getInputStream()) {
                    return new WebResourceResponse("application/json", "UTF-8", new ByteArrayInputStream(read(source)));
                }
            }
        } catch (IOException exception) {
            // The video remains directly selectable if YouTube cannot supply a title.
        } finally {
            if (connection != null) connection.disconnect();
        }
        return response("application/json", "{}");
    }

    private static WebResourceResponse response(String mime, String text) {
        return new WebResourceResponse(mime, "UTF-8", new ByteArrayInputStream(text.getBytes(StandardCharsets.UTF_8)));
    }

    private static byte[] read(InputStream source) throws IOException {
        ByteArrayOutputStream result = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        for (int length; (length = source.read(buffer)) != -1;) result.write(buffer, 0, length);
        return result.toByteArray();
    }
}
