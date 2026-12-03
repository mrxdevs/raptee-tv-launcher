package com.raptee.tv;

import android.app.Activity;
import android.graphics.Color;
import android.media.tv.TvContract;
import android.media.tv.TvView;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

public final class InputActivity extends Activity {
    private TvView tvView;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        String input = getIntent().getStringExtra("input");
        if (input == null) {
            finish();
            return;
        }
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);

        FrameLayout content = new FrameLayout(this);
        content.setBackgroundColor(Color.BLACK);
        tvView = new TvView(this);
        content.addView(tvView, new FrameLayout.LayoutParams(-1, -1));

        String label = getIntent().getStringExtra("label");
        TextView message = new TextView(this);
        message.setGravity(Gravity.CENTER);
        message.setTextColor(Color.WHITE);
        message.setTextSize(24);
        message.setText(label + " · Connecting…");
        content.addView(message, new FrameLayout.LayoutParams(-1, -1));
        setContentView(content);

        tvView.setCallback(new TvView.TvInputCallback() {
            @Override
            public void onVideoAvailable(String inputId) {
                message.setVisibility(View.GONE);
            }

            @Override
            public void onVideoUnavailable(String inputId, int reason) {
                message.setText(label + " · Waiting for signal");
                message.setVisibility(View.VISIBLE);
            }

            @Override
            public void onConnectionFailed(String inputId) {
                message.setText(label + " · Input unavailable");
                message.setVisibility(View.VISIBLE);
            }

            @Override
            public void onDisconnected(String inputId) {
                onConnectionFailed(inputId);
            }
        });
        tvView.tune(input, TvContract.buildChannelUriForPassthroughInput(input));
    }

    @Override
    protected void onDestroy() {
        if (tvView != null) tvView.reset();
        super.onDestroy();
    }
}
