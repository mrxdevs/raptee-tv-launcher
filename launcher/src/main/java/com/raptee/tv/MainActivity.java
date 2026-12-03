package com.raptee.tv;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.media.tv.TvInputInfo;
import android.media.tv.TvInputManager;
import android.net.ConnectivityManager;
import android.os.Bundle;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public final class MainActivity extends Activity {
    private static final String HOME_PAGE = "file:///android_asset/index.html";
    private WebView home;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().getDecorView().setBackgroundColor(Color.rgb(9, 13, 15));
        hideSystemBars();

        home = new WebView(this);
        home.setBackgroundColor(Color.rgb(9, 13, 15));
        home.getSettings().setJavaScriptEnabled(true);
        home.getSettings().setDomStorageEnabled(true);
        home.getSettings().setAllowContentAccess(false);
        home.getSettings().setAllowFileAccess(false);
        home.getSettings().setBlockNetworkLoads(true);
        home.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOME_PAGE.equals(request.getUrl().toString());
            }
        });
        home.addJavascriptInterface(new TvBridge(), "RapteeTV");
        setContentView(home);
        home.requestFocus();
        home.loadUrl(HOME_PAGE);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.hasCategory(Intent.CATEGORY_HOME)) {
            home.evaluateJavascript("window.rapteeGoHome && window.rapteeGoHome()", null);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    private void hideSystemBars() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        String key;
        switch (event.getKeyCode()) {
            case KeyEvent.KEYCODE_DPAD_LEFT: key = "ArrowLeft"; break;
            case KeyEvent.KEYCODE_DPAD_RIGHT: key = "ArrowRight"; break;
            case KeyEvent.KEYCODE_DPAD_UP: key = "ArrowUp"; break;
            case KeyEvent.KEYCODE_DPAD_DOWN: key = "ArrowDown"; break;
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_BUTTON_A:
            case KeyEvent.KEYCODE_ENTER: key = "Enter"; break;
            case KeyEvent.KEYCODE_BACK: key = "Escape"; break;
            default: return super.dispatchKeyEvent(event);
        }
        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            home.evaluateJavascript("window.rapteeRemoteKey && window.rapteeRemoteKey("
                    + JSONObject.quote(key) + "," + (event.getRepeatCount() > 0) + ")", null);
        }
        return true;
    }

    private void notifyHome(String message) {
        home.evaluateJavascript("window.rapteeStatus && window.rapteeStatus("
                + JSONObject.quote(message) + ")", null);
    }

    private void open(Intent intent, String unavailable) {
        try {
            startActivity(intent);
        } catch (android.content.ActivityNotFoundException | SecurityException exception) {
            notifyHome(unavailable);
        }
    }

    private Map<String, ResolveInfo> launcherApps() {
        Map<String, ResolveInfo> apps = new LinkedHashMap<>();
        PackageManager manager = getPackageManager();
        for (String category : new String[]{Intent.CATEGORY_LEANBACK_LAUNCHER, Intent.CATEGORY_LAUNCHER}) {
            Intent intent = new Intent(Intent.ACTION_MAIN).addCategory(category);
            for (ResolveInfo resolve : manager.queryIntentActivities(intent, 0)) {
                String packageName = resolve.activityInfo.packageName;
                if (!getPackageName().equals(packageName)) apps.putIfAbsent(packageName, resolve);
            }
        }
        return apps;
    }

    private void launchApp(String packageName, String label) {
        PackageManager manager = getPackageManager();
        Intent intent = manager.getLeanbackLaunchIntentForPackage(packageName);
        if (intent == null) intent = manager.getLaunchIntentForPackage(packageName);
        if (intent == null) {
            notifyHome(label + " is unavailable.");
            return;
        }
        open(intent, label + " is unavailable.");
    }

    private List<TvInputInfo> externalInputs() {
        TvInputManager manager = getSystemService(TvInputManager.class);
        if (manager == null) return Collections.emptyList();
        List<TvInputInfo> inputs = new ArrayList<>();
        for (TvInputInfo input : manager.getTvInputList()) {
            if (input.isPassthroughInput() && !input.isHidden(this) && input.getParentId() == null) {
                inputs.add(input);
            }
        }
        inputs.sort(Comparator.comparing(this::inputLabel, String.CASE_INSENSITIVE_ORDER));
        return inputs;
    }

    private String inputLabel(TvInputInfo input) {
        CharSequence label = input.loadCustomLabel(this);
        if (label == null || label.length() == 0) label = input.loadLabel(this);
        return label == null ? input.getId() : label.toString();
    }

    private JSONObject item(String id, String label) {
        JSONObject item = new JSONObject();
        try {
            item.put("id", id);
            item.put("name", label);
        } catch (JSONException impossible) {
            throw new IllegalStateException(impossible);
        }
        return item;
    }

    private final class TvBridge {
        @JavascriptInterface
        public boolean hasNetwork() {
            ConnectivityManager manager = getSystemService(ConnectivityManager.class);
            return manager != null && manager.getActiveNetwork() != null;
        }

        @JavascriptInterface
        public String getApps() {
            List<JSONObject> apps = new ArrayList<>();
            for (Map.Entry<String, ResolveInfo> app : launcherApps().entrySet()) {
                apps.add(item(app.getKey(), app.getValue().loadLabel(getPackageManager()).toString()));
            }
            apps.sort(Comparator.comparing(app -> app.optString("name"), String.CASE_INSENSITIVE_ORDER));
            return new JSONArray(apps).toString();
        }

        @JavascriptInterface
        public void launchFeatured(String id) {
            runOnUiThread(() -> {
                switch (id) {
                    case "netflix": MainActivity.this.launchApp("com.netflix.ninja", "Netflix"); break;
                    case "prime": MainActivity.this.launchApp("com.amazon.amazonvideo.livingroom", "Prime Video"); break;
                    case "youtube": MainActivity.this.launchApp("com.google.android.youtube.tv", "YouTube"); break;
                    default: break;
                }
            });
        }

        @JavascriptInterface
        public void launchApp(String id) {
            runOnUiThread(() -> MainActivity.this.launchApp(id, "This app"));
        }

        @JavascriptInterface
        public String getInputs() {
            JSONArray inputs = new JSONArray();
            for (TvInputInfo input : externalInputs()) inputs.put(item(input.getId(), inputLabel(input)));
            return inputs.toString();
        }

        @JavascriptInterface
        public void openInput(String id) {
            runOnUiThread(() -> {
                for (TvInputInfo input : externalInputs()) {
                    if (input.getId().equals(id)) {
                        open(new Intent(MainActivity.this, InputActivity.class)
                                .putExtra("input", id).putExtra("label", inputLabel(input)),
                                "This input is unavailable.");
                        return;
                    }
                }
                notifyHome("This input is unavailable.");
            });
        }

        @JavascriptInterface
        public void openSettings(String destination) {
            String action;
            switch (destination) {
                case "system": action = Settings.ACTION_SETTINGS; break;
                case "network": action = Settings.ACTION_WIFI_SETTINGS; break;
                case "home": action = Settings.ACTION_HOME_SETTINGS; break;
                default: return;
            }
            runOnUiThread(() -> open(new Intent(action), "These settings are unavailable."));
        }
    }
}
