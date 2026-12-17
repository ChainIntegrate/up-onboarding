package it.chainintegrate.account

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONObject

/** The app's own pages (assets/www): their WebView, their "Native" channel, the system bars. */
object Pages {
    fun page(name: String) = "https://${Bridge.ORIGIN_HOST}/assets/www/$name"

    fun supported() = WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) && WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)

    /** A WebView that shows only the app's files: nothing else loads in it; a link elsewhere opens in the browser.
     *  `loaded` runs when a page has finished loading (its client must stay this one: it serves the app's files). */
    @SuppressLint("SetJavaScriptEnabled")
    fun appWebView(context: Context, loaded: (() -> Unit)? = null): WebView {
        val web = WebView(context)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        val assets = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context)).build()
        web.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (request.url.host == Bridge.ORIGIN_HOST) assets.shouldInterceptRequest(request.url) else WebResourceResponse("text/plain", "utf-8", null)
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == Bridge.ORIGIN_HOST) return false
                if (request.url.scheme == "https") context.startActivity(Intent(Intent.ACTION_VIEW, request.url))
                return true
            }
            override fun onPageFinished(view: WebView, url: String) { loaded?.invoke() }
        }
        return web
    }

    /** The "Native" channel of the app's origin, main frame only: { id, method, args }. */
    fun listen(web: WebView, handler: (JavaScriptReplyProxy, Int, String, JSONObject) -> Unit) {
        WebViewCompat.addWebMessageListener(web, "Native", setOf("https://${Bridge.ORIGIN_HOST}")) { _, message, origin, isMainFrame, proxy ->
            if (!isMainFrame || origin.host != Bridge.ORIGIN_HOST) return@addWebMessageListener
            val m = try { JSONObject(message.data ?: "") } catch (e: Exception) { return@addWebMessageListener }
            handler(proxy, m.optInt("id"), m.optString("method"), m.optJSONObject("args") ?: JSONObject())
        }
    }

    /** Android 15 draws apps edge to edge: the view keeps clear of the status and navigation bars. */
    fun keepClearOfBars(view: View) {
        ViewCompat.setOnApplyWindowInsetsListener(view) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
    }
}
