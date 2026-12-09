package com.studiosstar.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.Dialog;
import android.app.DownloadManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.webkit.WebSettingsCompat;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewFeature;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class LauncherActivity extends Activity {

    private static final int FILE_CHOOSER_REQUEST_CODE = 1001;
    private static final int PERMISSIONS_REQUEST_CODE = 1002;
    private static final String APP_UA_TOKEN = " StudiosStarApp/5.5.0";

    private static final Set<String> INTERNAL_HOSTS = new HashSet<>(Arrays.asList(
            "appassets.androidplatform.net",
            "ais-pre-k3hnyzzkvjgkm7ywscypt7-567722766603.us-west1.run.app",
            "ais-dev-k3hnyzzkvjgkm7ywscypt7-567722766603.us-west1.run.app",
            "hale-bonbon-bdrm3.firebaseapp.com",
            "hale-bonbon-bdrm3.web.app",
            "apis.google.com",
            "accounts.google.com",
            "accounts.youtube.com"
    ));

    private FrameLayout rootContainer;
    private WebView mainWebView;
    private WebViewAssetLoader assetLoader;
    private LinearLayout splashOverlay;
    private LinearLayout offlineOverlay;
    private ValueCallback<Uri[]> filePathCallback;
    private PermissionRequest pendingWebPermissionRequest;
    private Dialog popupDialog;
    private WebView popupWebView;
    private String currentTargetUrl;
    private boolean splashDismissed = false;
    private boolean hadMainFrameError = false;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        assetLoader = new WebViewAssetLoader.Builder()
                .setDomain("appassets.androidplatform.net")
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        configureWindowColors();
        buildNativeUi();
        configureWebView(mainWebView, true);

        currentTargetUrl = resolveLaunchUrl(getIntent());
        mainWebView.loadUrl(currentTargetUrl);

        // Ensure splash screen never stays permanently even on very slow mobile networks
        mainHandler.postDelayed(this::dismissSplash, 7000);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String nextUrl = resolveLaunchUrl(intent);
        if (nextUrl != null && mainWebView != null) {
            currentTargetUrl = nextUrl;
            hideOfflineOverlay();
            mainWebView.loadUrl(nextUrl);
        }
    }

    private void configureWindowColors() {
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(Color.parseColor("#F6F4EF"));
        window.setNavigationBarColor(Color.parseColor("#F6F4EF"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    private void buildNativeUi() {
        rootContainer = new FrameLayout(this);
        rootContainer.setBackgroundColor(Color.parseColor("#F6F0E4"));

        // Handle edge-to-edge system bar insets cleanly on Android 10–16
        rootContainer.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets bars = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.ime()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            } else {
                view.setPadding(
                        insets.getSystemWindowInsetLeft(),
                        insets.getSystemWindowInsetTop(),
                        insets.getSystemWindowInsetRight(),
                        insets.getSystemWindowInsetBottom()
                );
            }
            return insets;
        });

        mainWebView = new WebView(this);
        mainWebView.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        rootContainer.addView(mainWebView);

        // Native Splash Overlay
        splashOverlay = new LinearLayout(this);
        splashOverlay.setOrientation(LinearLayout.VERTICAL);
        splashOverlay.setGravity(Gravity.CENTER);
        splashOverlay.setBackgroundColor(Color.parseColor("#F6F0E4"));
        splashOverlay.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.drawable.splash);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int logoSize = dp(180);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(logoSize, logoSize);
        logoParams.bottomMargin = dp(18);
        logo.setLayoutParams(logoParams);

        ProgressBar spinner = new ProgressBar(this);
        spinner.setIndeterminate(true);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            spinner.getIndeterminateDrawable().setTint(Color.parseColor("#9E2A2B"));
        }
        LinearLayout.LayoutParams spinnerParams = new LinearLayout.LayoutParams(dp(28), dp(28));
        spinner.setLayoutParams(spinnerParams);

        splashOverlay.addView(logo);
        splashOverlay.addView(spinner);
        rootContainer.addView(splashOverlay);

        // Native Offline / Error Retry Overlay (never expose browser error URL)
        offlineOverlay = new LinearLayout(this);
        offlineOverlay.setOrientation(LinearLayout.VERTICAL);
        offlineOverlay.setGravity(Gravity.CENTER);
        offlineOverlay.setBackgroundColor(Color.parseColor("#F6F0E4"));
        offlineOverlay.setPadding(dp(32), dp(32), dp(32), dp(32));
        offlineOverlay.setVisibility(View.GONE);
        offlineOverlay.setLayoutParams(new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));

        TextView offlineTitle = new TextView(this);
        offlineTitle.setText("Sin conexión con Studios Star");
        offlineTitle.setTextColor(Color.parseColor("#1F1D1A"));
        offlineTitle.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        offlineTitle.setTypeface(Typeface.SERIF, Typeface.BOLD);
        offlineTitle.setGravity(Gravity.CENTER);

        TextView offlineDesc = new TextView(this);
        offlineDesc.setText("Revisa tu conexión a internet e inténtalo de nuevo para abrir tu estudio.");
        offlineDesc.setTextColor(Color.parseColor("#6B655D"));
        offlineDesc.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        offlineDesc.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams descParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
        );
        descParams.topMargin = dp(10);
        descParams.bottomMargin = dp(22);
        offlineDesc.setLayoutParams(descParams);

        Button retryBtn = new Button(this);
        retryBtn.setText("Reintentar");
        retryBtn.setAllCaps(false);
        retryBtn.setTextColor(Color.WHITE);
        retryBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        GradientDrawable btnBg = new GradientDrawable();
        btnBg.setColor(Color.parseColor("#9E2A2B"));
        btnBg.setCornerRadius(dp(14));
        retryBtn.setBackground(btnBg);
        retryBtn.setPadding(dp(28), dp(12), dp(28), dp(12));
        retryBtn.setOnClickListener(v -> {
            hideOfflineOverlay();
            hadMainFrameError = false;
            mainWebView.loadUrl(currentTargetUrl != null ? currentTargetUrl : getString(R.string.launchUrl));
        });

        offlineOverlay.addView(offlineTitle);
        offlineOverlay.addView(offlineDesc);
        offlineOverlay.addView(retryBtn);
        rootContainer.addView(offlineOverlay);

        setContentView(rootContainer);
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebView(WebView webView, boolean isMain) {
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportMultipleWindows(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // Strip "; wv" token so embedded WebView behaves cleanly as a modern standalone mobile app
        String baseUa = WebSettings.getDefaultUserAgent(this)
                .replace("; wv)", ")")
                .replace("; wv", "");
        settings.setUserAgentString(baseUa + APP_UA_TOKEN);

        if (WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)) {
            WebSettingsCompat.setRequestedWithHeaderOriginAllowList(settings, Collections.emptySet());
        }

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);

        if (isMain) {
            webView.addJavascriptInterface(new AndroidDownloadBridge(), "StudiosStarNative");
            webView.setDownloadListener(createDownloadListener());
            webView.setWebViewClient(createMainWebViewClient());
            webView.setWebChromeClient(createMainWebChromeClient());
        }
    }

    private WebViewClient createMainWebViewClient() {
        return new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request != null ? request.getUrl() : null;
                if (uri != null && "appassets.androidplatform.net".equalsIgnoreCase(uri.getHost()) && assetLoader != null) {
                    String path = uri.getPath();
                    if (path == null || path.isEmpty() || "/".equals(path)) {
                        path = "/index.html";
                    }
                    if (!path.startsWith("/api/") && !path.startsWith("/downloads/")) {
                        String normalizedPath = path.startsWith("/www/")
                                ? path
                                : ("/www" + (path.startsWith("/") ? path : "/" + path));
                        Uri assetUri = uri.buildUpon().path(normalizedPath).clearQuery().fragment(null).build();
                        WebResourceResponse response = assetLoader.shouldInterceptRequest(assetUri);
                        if (response != null) {
                            return response;
                        }
                        if (!path.contains(".")) {
                            Uri fallbackUri = Uri.parse("https://appassets.androidplatform.net/www/index.html");
                            return assetLoader.shouldInterceptRequest(fallbackUri);
                        }
                    }
                }
                return super.shouldInterceptRequest(view, request);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request != null ? request.getUrl() : null;
                return handleUriNavigation(uri);
            }

            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                hadMainFrameError = false;
                injectStandaloneApiBase(view);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                CookieManager.getInstance().flush();

                if (url != null && !url.contains("__cookie_check.html")) {
                    injectStandaloneApiBase(view);
                    injectDownloadHook(view);
                    if (!hadMainFrameError) {
                        hideOfflineOverlay();
                    }
                    view.evaluateJavascript(
                            "(function(){var r=document.getElementById('root');return Boolean(r&&r.childElementCount>0);})();",
                            value -> {
                                if ("true".equals(value)) {
                                    dismissSplash();
                                } else {
                                    mainHandler.postDelayed(() -> dismissSplash(), 900);
                                }
                            }
                    );
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame()) {
                    hadMainFrameError = true;
                    dismissSplash();
                    showOfflineOverlay();
                }
            }
        };
    }

    private WebChromeClient createMainWebChromeClient() {
        return new WebChromeClient() {
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                if (request == null) return;
                runOnUiThread(() -> {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        List<String> needed = new ArrayList<>();
                        for (String res : request.getResources()) {
                            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)
                                    && checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.CAMERA);
                            }
                            if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)
                                    && checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                                needed.add(Manifest.permission.RECORD_AUDIO);
                            }
                        }
                        if (!needed.isEmpty()) {
                            pendingWebPermissionRequest = request;
                            requestPermissions(needed.toArray(new String[0]), PERMISSIONS_REQUEST_CODE);
                            return;
                        }
                    }
                    request.grant(request.getResources());
                });
            }

            @Override
            public boolean onShowFileChooser(
                    WebView webView,
                    ValueCallback<Uri[]> filePathCallbackParam,
                    FileChooserParams fileChooserParams
            ) {
                if (filePathCallback != null) {
                    filePathCallback.onReceiveValue(null);
                }
                filePathCallback = filePathCallbackParam;

                Intent intent;
                try {
                    intent = fileChooserParams.createIntent();
                    if (fileChooserParams.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) {
                        intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    }
                } catch (Exception e) {
                    intent = new Intent(Intent.ACTION_GET_CONTENT);
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    intent.setType("*/*");
                    intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                }

                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST_CODE);
                } catch (Exception e) {
                    filePathCallback = null;
                    Toast.makeText(LauncherActivity.this, "No se pudo abrir el selector de archivos.", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }

            @Override
            public boolean onCreateWindow(
                    WebView view,
                    boolean isDialog,
                    boolean isUserGesture,
                    Message resultMsg
            ) {
                if (resultMsg == null) return false;
                openAuthPopupWindow(resultMsg);
                return true;
            }
        };
    }

    private void openAuthPopupWindow(Message resultMsg) {
        if (popupDialog != null && popupDialog.isShowing()) {
            popupDialog.dismiss();
        }

        popupDialog = new Dialog(this, android.R.style.Theme_DeviceDefault_Light_NoActionBar);
        LinearLayout wrapper = new LinearLayout(this);
        wrapper.setOrientation(LinearLayout.VERTICAL);
        wrapper.setBackgroundColor(Color.parseColor("#F6F4EF"));

        // Compact header bar with close button (for OAuth login modal)
        LinearLayout topBar = new LinearLayout(this);
        topBar.setOrientation(LinearLayout.HORIZONTAL);
        topBar.setGravity(Gravity.CENTER_VERTICAL);
        topBar.setBackgroundColor(Color.parseColor("#F6F4EF"));
        topBar.setPadding(dp(16), dp(10), dp(12), dp(10));

        TextView titleView = new TextView(this);
        titleView.setText("Iniciar sesión — Studios Star");
        titleView.setTextColor(Color.parseColor("#1F1D1A"));
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(
                0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f
        );
        titleView.setLayoutParams(titleParams);

        Button closeBtn = new Button(this);
        closeBtn.setText("Cerrar");
        closeBtn.setAllCaps(false);
        closeBtn.setTextColor(Color.parseColor("#9E2A2B"));
        closeBtn.setBackgroundColor(Color.TRANSPARENT);
        closeBtn.setOnClickListener(v -> closePopupWindow());

        topBar.addView(titleView);
        topBar.addView(closeBtn);
        wrapper.addView(topBar);

        popupWebView = new WebView(this);
        popupWebView.setLayoutParams(new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
        ));
        configureWebView(popupWebView, false);

        popupWebView.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                CookieManager.getInstance().flush();
            }
        });

        popupWebView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onCloseWindow(WebView window) {
                closePopupWindow();
            }
        });

        wrapper.addView(popupWebView);
        popupDialog.setContentView(wrapper);
        popupDialog.setOnDismissListener(d -> {
            if (popupWebView != null) {
                popupWebView.destroy();
                popupWebView = null;
            }
        });
        popupDialog.show();

        WebView.WebViewTransport transport = (WebView.WebViewTransport) resultMsg.obj;
        transport.setWebView(popupWebView);
        resultMsg.sendToTarget();
    }

    private void closePopupWindow() {
        if (popupDialog != null) {
            if (popupDialog.isShowing()) {
                popupDialog.dismiss();
            }
            popupDialog = null;
        }
    }

    private boolean handleUriNavigation(Uri uri) {
        if (uri == null) return false;
        String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
        String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

        if ("http".equals(scheme) || "https".equals(scheme)) {
            if (INTERNAL_HOSTS.contains(host)) {
                return false;
            }
            openExternalUri(uri);
            return true;
        }

        openExternalUri(uri);
        return true;
    }

    private void openExternalUri(Uri uri) {
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            startActivity(intent);
        } catch (Exception ignored) {
            Toast.makeText(this, "No se encontró una aplicación para abrir este enlace.", Toast.LENGTH_SHORT).show();
        }
    }

    private String resolveLaunchUrl(Intent intent) {
        String defaultUrl = getString(R.string.launchUrl);
        if (intent == null) return defaultUrl;
        Uri data = intent.getData();
        if (data == null) return defaultUrl;
        String scheme = data.getScheme() != null ? data.getScheme().toLowerCase() : "";
        String host = data.getHost() != null ? data.getHost().toLowerCase() : "";
        if ("https".equals(scheme) && INTERNAL_HOSTS.contains(host)) {
            return data.toString();
        }
        return defaultUrl;
    }

    private DownloadListener createDownloadListener() {
        return (url, userAgent, contentDisposition, mimetype, contentLength) -> {
            if (url == null) return;

            if (url.startsWith("data:")) {
                saveDataUrlToDownloads(url, mimetype);
                return;
            }

            if (url.startsWith("blob:")) {
                String safeName = URLUtil.guessFileName("studios-star-archivo", contentDisposition, mimetype);
                String escapedUrl = url.replace("'", "\\'");
                String escapedName = safeName.replace("'", "\\'");
                mainWebView.evaluateJavascript(
                        "(function(){fetch('" + escapedUrl + "').then(function(r){return r.blob();}).then(function(b){var rd=new FileReader();rd.onloadend=function(){if(window.StudiosStarNative){window.StudiosStarNative.saveBase64File(String(rd.result||''),b.type||'" + (mimetype != null ? mimetype : "application/octet-stream") + "','" + escapedName + "');}};rd.readAsDataURL(b);});})();",
                        null
                );
                return;
            }

            try {
                DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
                String cookie = CookieManager.getInstance().getCookie(url);
                if (cookie != null) {
                    request.addRequestHeader("Cookie", cookie);
                }
                request.addRequestHeader("User-Agent", userAgent);
                String fileName = URLUtil.guessFileName(url, contentDisposition, mimetype);
                request.setMimeType(mimetype);
                request.setTitle(fileName);
                request.setDescription("Descargando desde Studios Star");
                request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                if (dm != null) {
                    dm.enqueue(request);
                    Toast.makeText(this, "Descargando " + fileName, Toast.LENGTH_SHORT).show();
                }
            } catch (Exception e) {
                openExternalUri(Uri.parse(url));
            }
        };
    }

    private void injectStandaloneApiBase(WebView view) {
        String apiOrigin = getString(R.string.apiOrigin).replace("\\", "\\\\").replace("'", "\\'");
        view.evaluateJavascript(
                "window.__STUDIOS_STAR_API_BASE__='" + apiOrigin + "';",
                null
        );
    }

    private void injectDownloadHook(WebView view) {
        String script = "(function(){" +
                "if(window.__ssDownloadHooked)return;" +
                "window.__ssDownloadHooked=true;" +
                "document.addEventListener('click',function(e){" +
                "var a=e.target&&e.target.closest?e.target.closest('a[download]'):null;" +
                "if(!a)return;" +
                "var href=a.getAttribute('href')||'';" +
                "var fname=a.getAttribute('download')||'studios-star-archivo';" +
                "if(href.indexOf('data:')===0&&window.StudiosStarNative){" +
                "e.preventDefault();" +
                "window.StudiosStarNative.saveBase64File(href,'',fname);" +
                "}else if(href.indexOf('blob:')===0&&window.StudiosStarNative){" +
                "e.preventDefault();" +
                "fetch(href).then(function(r){return r.blob();}).then(function(b){" +
                "var rd=new FileReader();" +
                "rd.onloadend=function(){window.StudiosStarNative.saveBase64File(String(rd.result||''),b.type||'',fname);};" +
                "rd.readAsDataURL(b);" +
                "}).catch(function(){});" +
                "}" +
                "},true);" +
                "})();";
        view.evaluateJavascript(script, null);
    }

    private void saveDataUrlToDownloads(String dataUrl, String fallbackMime) {
        new AndroidDownloadBridge().saveBase64File(dataUrl, fallbackMime != null ? fallbackMime : "", "studios-star-archivo");
    }

    private class AndroidDownloadBridge {
        @JavascriptInterface
        public void requestAppPermissions() {
            runOnUiThread(() -> requestRuntimeAppPermissions());
        }

        @JavascriptInterface
        public void saveBase64File(String dataUrlOrBase64, String mimeHint, String fileNameHint) {
            if (dataUrlOrBase64 == null || dataUrlOrBase64.isEmpty()) return;
            try {
                String mime = mimeHint != null ? mimeHint.trim() : "";
                String base64Payload = dataUrlOrBase64;
                int commaIdx = dataUrlOrBase64.indexOf(',');
                if (dataUrlOrBase64.startsWith("data:") && commaIdx > 0) {
                    String header = dataUrlOrBase64.substring(5, commaIdx);
                    int semiIdx = header.indexOf(';');
                    if (semiIdx > 0 && mime.isEmpty()) {
                        mime = header.substring(0, semiIdx);
                    }
                    base64Payload = dataUrlOrBase64.substring(commaIdx + 1);
                }

                if (mime.isEmpty()) {
                    mime = "application/octet-stream";
                }

                String safeName = (fileNameHint != null && !fileNameHint.trim().isEmpty())
                        ? fileNameHint.trim().replaceAll("[^a-zA-Z0-9._-]", "_")
                        : "studios-star-" + System.currentTimeMillis();

                if (!safeName.contains(".")) {
                    String ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime);
                    if (ext != null && !ext.isEmpty()) {
                        safeName = safeName + "." + ext;
                    }
                }

                byte[] bytes = Base64.decode(base64Payload, Base64.DEFAULT);

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                    values.put(MediaStore.Downloads.MIME_TYPE, mime);
                    values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/StudiosStar");
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri != null) {
                        try (OutputStream out = resolver.openOutputStream(uri)) {
                            if (out != null) {
                                out.write(bytes);
                            }
                        }
                    }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir != null && !dir.exists()) {
                        //noinspection ResultOfMethodCallIgnored
                        dir.mkdirs();
                    }
                    File outFile = new File(dir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(bytes);
                    }
                }

                final String finalName = safeName;
                runOnUiThread(() -> Toast.makeText(
                        LauncherActivity.this,
                        "Guardado en Descargas: " + finalName,
                        Toast.LENGTH_LONG
                ).show());
            } catch (Exception e) {
                runOnUiThread(() -> Toast.makeText(
                        LauncherActivity.this,
                        "No se pudo guardar el archivo.",
                        Toast.LENGTH_SHORT
                ).show());
            }
        }
    }

    private void dismissSplash() {
        if (splashDismissed || splashOverlay == null) return;
        splashDismissed = true;
        splashOverlay.animate()
                .alpha(0f)
                .setDuration(260)
                .withEndAction(() -> splashOverlay.setVisibility(View.GONE))
                .start();
    }

    private void showOfflineOverlay() {
        if (offlineOverlay != null) {
            offlineOverlay.setVisibility(View.VISIBLE);
        }
    }

    private void hideOfflineOverlay() {
        if (offlineOverlay != null) {
            offlineOverlay.setVisibility(View.GONE);
        }
    }

    private int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP,
                value,
                getResources().getDisplayMetrics()
        ));
    }

    private void requestRuntimeAppPermissions() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        List<String> missing = new ArrayList<>();
        String[] candidates;
        if (Build.VERSION.SDK_INT >= 33) {
            candidates = new String[]{
                    Manifest.permission.CAMERA,
                    Manifest.permission.RECORD_AUDIO,
                    Manifest.permission.POST_NOTIFICATIONS,
                    Manifest.permission.READ_MEDIA_IMAGES,
                    Manifest.permission.READ_MEDIA_VIDEO
            };
        } else if (Build.VERSION.SDK_INT <= 28) {
            candidates = new String[]{
                    Manifest.permission.CAMERA,
                    Manifest.permission.RECORD_AUDIO,
                    Manifest.permission.READ_EXTERNAL_STORAGE,
                    Manifest.permission.WRITE_EXTERNAL_STORAGE
            };
        } else {
            candidates = new String[]{
                    Manifest.permission.CAMERA,
                    Manifest.permission.RECORD_AUDIO,
                    Manifest.permission.READ_EXTERNAL_STORAGE
            };
        }
        for (String perm : candidates) {
            if (checkSelfPermission(perm) != PackageManager.PERMISSION_GRANTED) {
                missing.add(perm);
            }
        }
        if (!missing.isEmpty()) {
            requestPermissions(missing.toArray(new String[0]), PERMISSIONS_REQUEST_CODE);
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == PERMISSIONS_REQUEST_CODE) {
            if (pendingWebPermissionRequest != null) {
                PermissionRequest req = pendingWebPermissionRequest;
                pendingWebPermissionRequest = null;
                runOnUiThread(() -> req.grant(req.getResources()));
            }
            if (mainWebView != null) {
                mainWebView.evaluateJavascript(
                        "window.dispatchEvent(new Event('studiosstar-native-permissions'));",
                        null
                );
            }
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER_REQUEST_CODE && filePathCallback != null) {
            Uri[] results = null;
            if (resultCode == RESULT_OK && data != null) {
                if (data.getClipData() != null) {
                    int count = data.getClipData().getItemCount();
                    results = new Uri[count];
                    for (int i = 0; i < count; i++) {
                        results[i] = data.getClipData().getItemAt(i).getUri();
                    }
                } else if (data.getData() != null) {
                    results = new Uri[]{data.getData()};
                }
            }
            filePathCallback.onReceiveValue(results);
            filePathCallback = null;
        }
    }

    @Override
    public void onBackPressed() {
        if (popupDialog != null && popupDialog.isShowing()) {
            if (popupWebView != null && popupWebView.canGoBack()) {
                popupWebView.goBack();
            } else {
                closePopupWindow();
            }
            return;
        }
        if (mainWebView != null && mainWebView.canGoBack()) {
            mainWebView.goBack();
            return;
        }
        super.onBackPressed();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    @Override
    protected void onDestroy() {
        closePopupWindow();
        if (mainWebView != null) {
            mainWebView.destroy();
        }
        super.onDestroy();
    }
}
