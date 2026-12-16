package it.chainintegrate.account

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.journeyapps.barcodescanner.ScanContract
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * The app's screen is a web page from the app's own files (assets/www, the shared JavaScript of the extension),
 * shown at https://appassets.androidplatform.net/assets/www/. The page asks this activity, through the "Native"
 * message channel (that origin only), for what a page cannot do: the Keystore's secret (KeyVault, after the
 * fingerprint, face or PIN), the camera's QR, the account service (BuildConfig.SERVICE only), a small store.
 * Messages: { id, method, args } → { id, ok: true, result } or { id, ok: false, error }.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var vault: KeyVault
    private val io = Executors.newCachedThreadPool()
    private var scanReply: Pair<JavaScriptReplyProxy, Int>? = null

    private val scan = registerForActivityResult(ScanContract()) { r ->
        val (proxy, id) = scanReply ?: return@registerForActivityResult
        scanReply = null
        if (r.contents == null) answer(proxy, id, null, "cancelled") else answer(proxy, id, r.contents, null)
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        vault = KeyVault(this)
        web = WebView(this)
        setContentView(web)
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
        }
        val assets = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? = assets.shouldInterceptRequest(request.url)
            // The app's pages only; any other link opens in the phone's browser.
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                if (request.url.host == ORIGIN_HOST) return false
                if (request.url.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, request.url))
                return true
            }
        }
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER)) {
            web.loadData("<p>Aggiorna Android System WebView dal Play Store. / Update Android System WebView from the Play Store.</p>", "text/html", "utf-8")
            return
        }
        WebViewCompat.addWebMessageListener(web, "Native", setOf("https://$ORIGIN_HOST")) { _, message, origin, isMainFrame, proxy ->
            if (!isMainFrame || origin.host != ORIGIN_HOST) return@addWebMessageListener
            val m = try { JSONObject(message.data ?: "") } catch (e: Exception) { return@addWebMessageListener }
            handle(proxy, m.optInt("id"), m.optString("method"), m.optJSONObject("args") ?: JSONObject())
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        web.loadUrl("https://$ORIGIN_HOST/assets/www/index.html")
    }

    private fun answer(proxy: JavaScriptReplyProxy, id: Int, result: Any?, error: String?) {
        val o = JSONObject().put("id", id).put("ok", error == null)
        if (error != null) o.put("error", error) else o.put("result", result ?: JSONObject.NULL)
        runOnUiThread { proxy.postMessage(o.toString()) }
    }

    private fun handle(proxy: JavaScriptReplyProxy, id: Int, method: String, args: JSONObject) {
        when (method) {
            "hasKey" -> answer(proxy, id, vault.exists(), null)
            "unlock" -> unlock(proxy, id, args.optBoolean("create"))
            "scan" -> {
                if (scanReply != null) { answer(proxy, id, null, "busy"); return }
                scanReply = proxy to id
                scan.launch(ScanOptions().setDesiredBarcodeFormats(ScanOptions.QR_CODE).setPrompt(getString(R.string.scan_prompt)).setBeepEnabled(false).setOrientationLocked(false))
            }
            "post" -> io.execute { post(proxy, id, args.optString("path"), args.optString("body")) }
            "get" -> answer(proxy, id, store().getString(args.optString("key"), null), null)
            "set" -> {
                val k = args.optString("key")
                if (args.isNull("value")) store().edit().remove(k).apply() else store().edit().putString(k, args.optString("value")).apply()
                answer(proxy, id, true, null)
            }
            "openUrl" -> {
                val u = Uri.parse(args.optString("url"))
                if (u.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, u))
                answer(proxy, id, true, null)
            }
            else -> answer(proxy, id, null, "unknown_method")
        }
    }

    private fun store() = getSharedPreferences("store", Context.MODE_PRIVATE)

    // The owner's fingerprint, face or PIN, then the Keystore key is usable for a few seconds: the secret.
    private fun unlock(proxy: JavaScriptReplyProxy, id: Int, create: Boolean) {
        if (!(getSystemService(KEYGUARD_SERVICE) as KeyguardManager).isDeviceSecure) { answer(proxy, id, null, "no_lock"); return }
        if (!create && !vault.exists()) { answer(proxy, id, null, "no_key"); return }
        val prompt = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                io.execute {
                    try { answer(proxy, id, if (create) vault.create() else vault.secret(), null) }
                    catch (e: Exception) { answer(proxy, id, null, "keystore") }
                }
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) { answer(proxy, id, null, "cancelled") }
        })
        prompt.authenticate(BiometricPrompt.PromptInfo.Builder()
            .setTitle(getString(R.string.unlock_title))
            .setSubtitle(getString(R.string.unlock_subtitle))
            .setAllowedAuthenticators(BIOMETRIC_STRONG or DEVICE_CREDENTIAL)
            .build())
    }

    // The account service only: BuildConfig.SERVICE + /api/…, JSON in, the status and the text out.
    private fun post(proxy: JavaScriptReplyProxy, id: Int, path: String, body: String) {
        if (!Regex("^/api/[a-z/]+$").matches(path)) { answer(proxy, id, null, "bad_path"); return }
        try {
            val c = URL(BuildConfig.SERVICE + path).openConnection() as HttpURLConnection
            c.requestMethod = "POST"; c.connectTimeout = 20000; c.readTimeout = 30000; c.doOutput = true
            c.setRequestProperty("content-type", "application/json")
            c.outputStream.use { it.write(body.toByteArray()) }
            val status = c.responseCode
            val text = (if (status < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            answer(proxy, id, JSONObject().put("status", status).put("body", text), null)
        } catch (e: Exception) { answer(proxy, id, null, "network") }
    }

    companion object { const val ORIGIN_HOST = "appassets.androidplatform.net" }
}
