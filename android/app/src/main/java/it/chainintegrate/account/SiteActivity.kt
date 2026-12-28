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
import java.util.Date
import java.util.Locale
import java.util.UUID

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
    // A site's "choose a file": Android's file chooser, its answer back to the page.
    private var chooserCallback: android.webkit.ValueCallback<Array<Uri>>? = null
    private val chooser = registerForActivityResult(androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult()) { r ->
        chooserCallback?.onReceiveValue(android.webkit.WebChromeClient.FileChooserParams.parseResult(r.resultCode, r.data))
        chooserCallback = null
    }
    // The signing window: one at a time; its answer goes back to the engine's "sign" call.
    private var signing: Pair<JavaScriptReplyProxy, Int>? = null
    private val signer = registerForActivityResult(androidx.activity.result.contract.ActivityResultContracts.StartActivityForResult()) { r ->
        val (proxy, id) = signing ?: return@registerForActivityResult
        signing = null
        val a = r.data?.getStringExtra("answer")?.let { try { JSONObject(it) } catch (e: Exception) { null } }
        bridge.answer(proxy, id, a ?: JSONObject().put("error", JSONObject().put("code", 4001).put("message", "The request was cancelled.")), null)
    }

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
        }
        val host = TextView(this).apply { setTextColor(Color.parseColor("#9fb0c2")); setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f); text = Uri.parse(url).host }
        val titles = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f); addView(title); addView(host) }
        val close = Button(this, null, android.R.attr.borderlessButtonStyle).apply {
            text = "✕"; setTextColor(Color.WHITE); setTextSize(TypedValue.COMPLEX_UNIT_SP, 20f); minWidth = dp(48); minHeight = dp(40); minimumHeight = dp(40)
            setOnClickListener { finish() }; contentDescription = "Close"
        }
        bar.addView(titles); bar.addView(close)

        site = WebView(this).apply { layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f) }
        engine = Pages.appWebView(this) { if (!engineReady) { engineReady = true; queued.forEach { it() }; queued.clear() } }.apply { visibility = View.GONE }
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
            } else if (method == "sign") {
                // A request the engine checked against the catalog: the signing window shows it and answers.
                if (signing != null) { bridge.answer(proxy, id, JSONObject().put("error", JSONObject().put("code", -32002).put("message", "A request of this site is already waiting for confirmation.")), null); return@listen }
                signing = proxy to id
                signer.launch(Intent(this, SignerActivity::class.java).putExtra("request", args.optJSONObject("request")?.toString() ?: "{}"))
            } else if (!bridge.handle(proxy, id, method, args)) bridge.answer(proxy, id, null, "unknown_method")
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
        // EIP-6963's announcement, given to the provider at injection (one id per opening of the site).
        val info = JSONObject().put("uuid", UUID.randomUUID().toString()).put("name", "ChainIntegrate Account").put("rdns", "it.chainintegrate.account").put("icon", ICON)
        site.webChromeClient = siteChrome()
        // A file the site offers by a link (Content-Disposition, or a download link): Android's download manager, into
        // Download, with the site's cookies. Files the page makes itself (blob: or data:) come through the provider.
        site.setDownloadListener { url, userAgent, contentDisposition, mimeType, _ ->
            val u = Uri.parse(url)
            if (u.scheme != "https" || originOf(u) !in origins) return@setDownloadListener
            val name = safeName(android.webkit.URLUtil.guessFileName(url, contentDisposition, mimeType))
            if (CieFile.isStatement(u)) { signWithCard(url); return@setDownloadListener }
            val req = android.app.DownloadManager.Request(u).setMimeType(mimeType).setTitle(name)
                .addRequestHeader("User-Agent", userAgent)
                .setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, name)
            android.webkit.CookieManager.getInstance().getCookie(url)?.let { req.addRequestHeader("Cookie", it) }
            (getSystemService(DOWNLOAD_SERVICE) as android.app.DownloadManager).enqueue(req)
            toast(getString(R.string.download_started, name))
        }
        val provider = assets.open("www/site-provider.js").bufferedReader().use { it.readText() }.replace("/*INFO*/null", info.toString())
        WebViewCompat.addDocumentStartJavaScript(site, provider, origins)
        WebViewCompat.addWebMessageListener(site, "ChainIntegrateAccountApp", origins) { _, message, sourceOrigin, isMainFrame, proxy ->
            val origin = originOf(sourceOrigin)
            if (!isMainFrame || origin !in origins) return@addWebMessageListener
            val m = try { JSONObject(message.data ?: "") } catch (e: Exception) { return@addWebMessageListener }
            when (m.optString("kind")) {
                "download" -> saveDownload(m.optString("name"), m.optString("type"), m.optString("data"))
                "request" -> withEngine {
                    val n = ++seq
                    pending[n] = proxy to m.optInt("id")
                    val req = JSONObject().put("id", n).put("origin", origin).put("method", m.optString("method")).put("params", m.opt("params") ?: JSONObject.NULL)
                    engine.evaluateJavascript("Engine.request($req)", null)
                    // A request never left waiting: no answer in 10 minutes (a confirmation may take a while) is an error.
                    site.postDelayed({
                        pending.remove(n)?.let { p -> p.first.postMessage(JSONObject().put("kind", "response").put("id", p.second)
                            .put("error", JSONObject().put("code", -32603).put("message", "ChainIntegrate Account did not answer.")).toString()) }
                    }, 600000)
                }
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (site.canGoBack()) site.goBack() else finish() }
        })
        site.loadUrl(url)
    }

    companion object {
        // EIP-6963's icon: the app's mark, small (a data URL, as the standard asks).
        private val ICON = "data:image/svg+xml;base64," + android.util.Base64.encodeToString(
            "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 48 48\"><rect width=\"48\" height=\"48\" rx=\"10\" fill=\"#0b5cad\"/><text x=\"24\" y=\"32\" font-family=\"sans-serif\" font-size=\"22\" font-weight=\"700\" fill=\"#fff\" text-anchor=\"middle\">CI</text></svg>".toByteArray(), android.util.Base64.NO_WRAP)
    }

    // The site's own dialogs (alert, confirm, prompt, leaving the page), as the phone's, named by the site's host.
    private fun siteChrome() = object : android.webkit.WebChromeClient() {
        private fun dialog(view: WebView) = androidx.appcompat.app.AlertDialog.Builder(this@SiteActivity).setTitle(Uri.parse(view.url ?: "").host ?: "")
        override fun onJsAlert(view: WebView, url: String?, message: String?, result: android.webkit.JsResult): Boolean {
            dialog(view).setMessage(message ?: "").setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }.setOnCancelListener { result.confirm() }.show(); return true
        }
        override fun onJsConfirm(view: WebView, url: String?, message: String?, result: android.webkit.JsResult): Boolean {
            dialog(view).setMessage(message ?: "").setPositiveButton(android.R.string.ok) { _, _ -> result.confirm() }
                .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }.setOnCancelListener { result.cancel() }.show(); return true
        }
        override fun onJsPrompt(view: WebView, url: String?, message: String?, defaultValue: String?, result: android.webkit.JsPromptResult): Boolean {
            val input = android.widget.EditText(this@SiteActivity).apply { setText(defaultValue ?: "") }
            dialog(view).setMessage(message ?: "").setView(input).setPositiveButton(android.R.string.ok) { _, _ -> result.confirm(input.text.toString()) }
                .setNegativeButton(android.R.string.cancel) { _, _ -> result.cancel() }.setOnCancelListener { result.cancel() }.show(); return true
        }
        override fun onJsBeforeUnload(view: WebView, url: String?, message: String?, result: android.webkit.JsResult): Boolean = onJsConfirm(view, url, message, result)
        override fun onShowFileChooser(view: WebView, callback: android.webkit.ValueCallback<Array<Uri>>, params: FileChooserParams): Boolean {
            chooserCallback?.onReceiveValue(null)
            chooserCallback = null
            // The file just signed in CieSign and shared with this app: given at once, to the verification's site only
            // (once: asked again, the person chooses).
            if (Uri.parse(view.url ?: "").let { it.scheme == "https" && it.host == CieFile.HOST }) {
                val signed = CieFile.recent(this@SiteActivity)
                if (signed != null && signed.lastModified() != cieGiven) {
                    cieGiven = signed.lastModified(); callback.onReceiveValue(arrayOf(CieFile.uriOf(this@SiteActivity, signed))); toast(getString(R.string.cie_given)); return true
                }
                if (cieGiven != 0L) CieFile.forget(this@SiteActivity)
            }
            chooserCallback = callback
            val pick = params.createIntent()
            // An extension (".p7m") is not a type Android's chooser knows: every file is offered, the page checks it.
            if (params.acceptTypes.any { a -> a.split(",").any { it.trim().startsWith(".") } }) { pick.type = "*/*"; pick.removeExtra(Intent.EXTRA_MIME_TYPES) }
            return try { chooser.launch(pick); true } catch (e: Exception) { chooserCallback = null; callback.onReceiveValue(null); false }
        }
    }

    // The text the identity card signs: saved, then the steps to do in CieSign (CieFile), with the file's name.
    private var cieGiven = 0L // the signed file already given to the page (its time), 0 when none
    private fun signWithCard(url: String) {
        cieGiven = 0L
        CieFile.forget(this)
        val it = Locale.getDefault().language == "it"
        bridge.io.execute {
            val name = try { CieFile.save(applicationContext, url, CieFile.nameFor(Date(), it)) } catch (e: Exception) { null }
            runOnUiThread { if (!isFinishing) { if (name == null) toast(getString(R.string.download_failed)) else cieSteps(name, it) } }
        }
    }
    private fun cieSteps(name: String, it: Boolean) {
        val there = CieFile.installed(this)
        val dialog = androidx.appcompat.app.AlertDialog.Builder(this)
            .setTitle(if (it) "Firma con la carta" else "Sign with the card")
            .setMessage(if (it) "Ho salvato nella cartella Download il file:\n\n$name\n\n1. In CieSign premi «Firma» e scegli questo file. I file più vecchi possono comparire per primi.\n\n2. Scegli il formato CAdES (.p7m), appoggia la carta e scrivi il PIN.\n\n3. Alla fine premi «Condividi» e scegli ChainIntegrate Account: il file firmato si allega da solo."
                else "Saved in the Download folder, the file:\n\n$name\n\n1. In CieSign press «Sign» and choose this file. Older files may be listed first.\n\n2. Choose the CAdES (.p7m) format, hold the card against the phone and type its PIN.\n\n3. At the end press «Share» and choose ChainIntegrate Account: the signed file is attached by itself.")
            .setNegativeButton(if (it) "Chiudi" else "Close", null)
        if (there) dialog.setPositiveButton(if (it) "Apri CieSign" else "Open CieSign") { _, _ -> CieFile.openCieSign(this) }
        else dialog.setPositiveButton(if (it) "Installa CieSign" else "Install CieSign") { _, _ -> try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(CieFile.STORE))) } catch (e: Exception) { /* no browser */ } }
        dialog.show()
    }

    // Back from CieSign with the signed file: put in the page's file field, as if chosen there (attach-file.js checks
    // the page is the verification's and has the field). Tried again every second while this screen is in front, for a
    // page still loading or at an earlier step. The page sends it only when the person presses its button.
    private var resumed = false
    private val attach = Runnable { attachSigned() }
    private fun attachSigned() {
        site.removeCallbacks(attach)
        val f = CieFile.recent(this) ?: return
        val stamp = f.lastModified()
        if (!resumed || stamp == cieGiven) return
        if (Uri.parse(site.url ?: "").let { it.scheme == "https" && it.host == CieFile.HOST }) {
            val data = try { android.util.Base64.encodeToString(f.readBytes(), android.util.Base64.NO_WRAP) } catch (e: Exception) { return }
            site.evaluateJavascript(attachScript.replace("/*DATA*/", data)) { r ->
                if (r == "true") { cieGiven = stamp; toast(getString(R.string.cie_given)) }
            }
        }
        site.postDelayed(attach, 1000)
    }
    private val attachScript by lazy { assets.open("www/attach-file.js").bufferedReader().use { it.readText() } }
    override fun onResume() { super.onResume(); resumed = true; if (::site.isInitialized) attachSigned() }
    override fun onPause() { resumed = false; if (::site.isInitialized) site.removeCallbacks(attach); super.onPause() }

    // A file the page made itself (a CSV, a PDF: a blob: or data: link with a download name), sent by the provider as
    // base64: saved into Download (MediaStore, no permission), at most 20 MB.
    private fun saveDownload(name: String, type: String, data: String) {
        val bytes = try { android.util.Base64.decode(data, android.util.Base64.DEFAULT) } catch (e: Exception) { return }
        if (bytes.isEmpty() || bytes.size > 20 * 1024 * 1024) return
        val file = safeName(name)
        bridge.io.execute {
            try {
                val values = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.Downloads.DISPLAY_NAME, file)
                    put(android.provider.MediaStore.Downloads.MIME_TYPE, if (Regex("^[a-z]+/[\\w.+-]+$").matches(type)) type else "application/octet-stream")
                }
                val uri = contentResolver.insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: throw IllegalStateException()
                contentResolver.openOutputStream(uri)!!.use { it.write(bytes) }
                runOnUiThread { toast(getString(R.string.download_saved, file)) }
            } catch (e: Exception) { runOnUiThread { toast(getString(R.string.download_failed)) } }
        }
    }
    private fun safeName(n: String) = n.replace(Regex("[^\\w. ()-]"), "_").trim().take(100).ifEmpty { "download" }
    private fun toast(s: String) = android.widget.Toast.makeText(this, s, android.widget.Toast.LENGTH_LONG).show()

    private fun withEngine(f: () -> Unit) { if (engineReady) f() else queued.add(f) }
    private fun originOf(u: Uri) = "${u.scheme}://${u.host}" + (if (u.port != -1) ":${u.port}" else "")
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onDestroy() {
        if (cieGiven != 0L) CieFile.forget(this)
        if (::site.isInitialized) site.destroy()
        if (::engine.isInitialized) engine.destroy()
        super.onDestroy()
    }
}
