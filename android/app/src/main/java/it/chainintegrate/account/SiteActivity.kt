package it.chainintegrate.account

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import org.json.JSONObject

/**
 * A ChainIntegrate project's site, opened from the app's home: as in a browser with the extension, the site sees the
 * account only through the provider (assets/www/site-provider.js), injected at document start into the catalog's sites
 * only, and its requests are answered by the engine (assets/www/engine.html: shared/catalog.js, the same rules as the
 * extension), an invisible page of the app's own origin, with its "Native" channel (Bridge). A link to any other site
 * opens in the phone's browser.
 * Extras: "url" (a catalog site's page), "name" (the project's), "origins" (the catalog's sites, https://host).
 */
class SiteActivity : AppCompatActivity() {
    private lateinit var site: WebView
    private lateinit var engine: WebView
    private lateinit var bridge: Bridge
    private lateinit var origins: Set<String>
    private var engineReady = false
    private val queued = mutableListOf<() -> Unit>()
    private var seq = 0
    private val pending = HashMap<Int, Pair<JavaScriptReplyProxy, Int>>() // engine's id -> (the site's channel, the site's id)

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = Bridge(this)
        origins = (intent.getStringArrayExtra("origins") ?: emptyArray()).toSet()
        val url = intent.getStringExtra("url") ?: ""
        if (!Pages.supported() || origins.none { url.startsWith("$it/") }) { finish(); return }

        val root = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(Color.parseColor("#10161d")) }
        val bar = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; setPadding(dp(14), dp(6), dp(6), dp(6)) }
        val title = TextView(this).apply {
            text = intent.getStringExtra("name") ?: ""; setTextColor(Color.WHITE); setTextSize(TypedValue.COMPLEX_UNIT_SP, 17f)
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
        }
        val host = TextView(this).apply { setTextColor(Color.parseColor("#9fb0c2")); setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f); text = Uri.parse(url).host }
        val titles = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f); addView(title); addView(host) }
        val close = Button(this).apply { text = "✕"; setOnClickListener { finish() }; contentDescription = "Close" }
        bar.addView(titles); bar.addView(close)

        site = WebView(this).apply { layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f) }
        engine = Pages.appWebView(this).apply { visibility = View.GONE }
        root.addView(bar); root.addView(site); root.addView(engine)
        setContentView(root)
        Pages.keepClearOfBars(root)

        // The engine: the app's own page, the rules; it answers the site through "siteReply".
        Pages.listen(engine) { proxy, id, method, args ->
            if (method == "siteReply") {
                val p = pending.remove(args.optInt("id"))
                if (p != null) {
                    val out = JSONObject().put("kind", "response").put("id", p.second)
                    if (args.has("error")) out.put("error", args.get("error")) else out.put("result", args.opt("result") ?: JSONObject.NULL)
                    p.first.postMessage(out.toString())
                }
                bridge.answer(proxy, id, true, null)
            } else if (!bridge.handle(proxy, id, method, args)) bridge.answer(proxy, id, null, "unknown_method")
        }
        engine.webViewClient = object : WebViewClientCompat() {
            override fun onPageFinished(view: WebView, u: String) { engineReady = true; queued.forEach { it() }; queued.clear() }
        }
        engine.loadUrl(Pages.page("engine.html"))

        // The site: an ordinary page, with the provider injected only into the catalog's sites.
        site.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        site.webViewClient = object : WebViewClientCompat() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (originOf(request.url) in origins) return false
                if (request.url.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, request.url))
                return true
            }
        }
        val provider = assets.open("www/site-provider.js").bufferedReader().use { it.readText() }
        WebViewCompat.addDocumentStartJavaScript(site, provider, origins)
        WebViewCompat.addWebMessageListener(site, "ChainIntegrateAccountApp", origins) { _, message, sourceOrigin, isMainFrame, proxy ->
            val origin = originOf(sourceOrigin)
            if (!isMainFrame || origin !in origins) return@addWebMessageListener
            val m = try { JSONObject(message.data ?: "") } catch (e: Exception) { return@addWebMessageListener }
            when (m.optString("kind")) {
                "hello" -> withEngine {
                    engine.evaluateJavascript("JSON.stringify(Engine.hello(${JSONObject.quote(origin)}))") { r ->
                        val h = try { JSONObject(JSONObject("{\"v\":$r}").getString("v")) } catch (e: Exception) { null }
                        if (h != null && h.optBoolean("ok")) proxy.postMessage(JSONObject().put("kind", "ready").put("info", h.getJSONObject("info")).toString())
                    }
                }
                "request" -> withEngine {
                    val n = ++seq
                    pending[n] = proxy to m.optInt("id")
                    val req = JSONObject().put("id", n).put("origin", origin).put("method", m.optString("method")).put("params", m.opt("params") ?: JSONObject.NULL)
                    engine.evaluateJavascript("Engine.request($req)", null)
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (site.canGoBack()) site.goBack() else finish() }
        })
        site.loadUrl(url)
    }

    private fun withEngine(f: () -> Unit) { if (engineReady) f() else queued.add(f) }
    private fun originOf(u: Uri) = "${u.scheme}://${u.host}" + (if (u.port != -1) ":${u.port}" else "")
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        if (::site.isInitialized) site.destroy()
        if (::engine.isInitialized) engine.destroy()
        super.onDestroy()
    }
}
