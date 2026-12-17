package it.chainintegrate.account

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewAssetLoader
import androidx.webkit.WebViewClientCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import javax.crypto.Cipher

/**
 * The app's screen is a web page from the app's own files (assets/www), shown at
 * https://appassets.androidplatform.net/assets/www/. The page asks this activity, through the "Native" message
 * channel (that origin, main frame only), for what a page must not or cannot do:
 *   status                 { exists, address, hardware }: the phone's key (PhoneKey), no prompt
 *   create { lang }        the key made, after the owner's fingerprint, face or PIN → its address
 *   signPair { id, account, lang }   the pairing's answer (PhoneKey.pairMessage), built and signed here after the
 *                          prompt, which names the account → the signature. The page never has a digest signed.
 *   scan                   a QR's text, by Google's code scanner (no camera permission for the app)
 *   post { path, body }    the account service, BuildConfig.SERVICE + one of PATHS only: the app reaches nothing
 *                          else (no RPC node: its address and key stay on the server)
 *   get / set { key, value }   the app's private store (not backed up)
 *   info                   { version }
 *   health                 the service's /api/health (the latest released APK, for the update notice)
 *   openUrl { url }        an https link in the phone's browser
 * Messages: { id, method, args } → { id, ok: true, result } or { id, ok: false, error }.
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var key: PhoneKey
    private val io = Executors.newCachedThreadPool()
    private var prompting = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        key = PhoneKey(this)
        web = WebView(this)
        setContentView(web)
        // Android 15 draws apps edge to edge: the page keeps clear of the status and navigation bars.
        ViewCompat.setOnApplyWindowInsetsListener(web) { v, insets ->
            val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        web.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            allowFileAccess = false
            allowContentAccess = false
            setSupportMultipleWindows(false)
        }
        val assets = WebViewAssetLoader.Builder().addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this)).build()
        web.webViewClient = object : WebViewClientCompat() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                if (request.url.host == ORIGIN_HOST) assets.shouldInterceptRequest(request.url) else WebResourceResponse("text/plain", "utf-8", null)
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
        val it = args.optString("lang") == "it"
        when (method) {
            "status" -> answer(proxy, id, JSONObject().put("exists", key.exists()).put("address", key.address() ?: JSONObject.NULL).put("hardware", key.hardware() ?: JSONObject.NULL), null)
            "create" -> {
                if (key.exists()) { answer(proxy, id, null, "exists"); return }
                val cipher = try { key.encryptCipher() } catch (e: Exception) { answer(proxy, id, null, "keystore"); return }
                prompt(proxy, id, cipher,
                    if (it) "Crea la chiave di questo telefono" else "Create this phone's key",
                    if (it) "La chiave resta nel telefono, protetta dalla tua impronta, dal volto o dal PIN." else "The key stays in the phone, guarded by your fingerprint, face or PIN.") { c -> key.create(c) }
            }
            "signPair" -> {
                val pairId = args.optString("id"); val account = args.optString("account")
                val address = key.address()
                if (address == null) { answer(proxy, id, null, "no_key"); return }
                val message = try { PhoneKey.pairMessage(pairId, address) } catch (e: Exception) { answer(proxy, id, null, "bad_request"); return }
                if (!PhoneKey.isAddress(account)) { answer(proxy, id, null, "bad_request"); return }
                val cipher = try { key.decryptCipher() } catch (e: KeyPermanentlyInvalidatedException) { answer(proxy, id, null, "invalidated"); return }
                    catch (e: Exception) { answer(proxy, id, null, "keystore"); return }
                val acc = PhoneKey.checksum(account)
                prompt(proxy, id, cipher,
                    if (it) "Collega questo telefono" else "Link this phone",
                    if (it) "Collega questo telefono all'account $acc. Conferma solo se l'hai chiesto tu dall'estensione sul tuo computer."
                    else "Link this phone to the account $acc. Confirm only if you asked for it from the extension on your computer.") { c -> key.signMessage(c, message) }
            }
            "scan" -> scan(proxy, id)
            "post" -> {
                val path = args.optString("path")
                if (path !in PATHS) { answer(proxy, id, null, "bad_path"); return }
                io.execute { post(proxy, id, path, args.optString("body")) }
            }
            "get" -> answer(proxy, id, store().getString(args.optString("key"), null), null)
            "set" -> {
                val k = args.optString("key")
                if (args.isNull("value")) store().edit().remove(k).apply() else store().edit().putString(k, args.optString("value")).apply()
                answer(proxy, id, true, null)
            }
            "info" -> answer(proxy, id, JSONObject().put("version", BuildConfig.VERSION_NAME), null)
            "health" -> io.execute { health(proxy, id) }
            "openUrl" -> {
                val u = Uri.parse(args.optString("url"))
                if (u.scheme == "https") startActivity(Intent(Intent.ACTION_VIEW, u))
                answer(proxy, id, true, null)
            }
            else -> answer(proxy, id, null, "unknown_method")
        }
    }

    private fun store() = getSharedPreferences("store", Context.MODE_PRIVATE)

    // The system prompt (fingerprint, face or the screen lock's PIN), bound to the cipher: the Keystore releases the
    // AES key for this one operation only after it succeeds. One prompt at a time.
    private fun prompt(proxy: JavaScriptReplyProxy, id: Int, cipher: Cipher, title: String, description: String, then: (Cipher) -> String) {
        if (!(getSystemService(KEYGUARD_SERVICE) as KeyguardManager).isDeviceSecure) { answer(proxy, id, null, "no_lock"); return }
        if (prompting) { answer(proxy, id, null, "busy"); return }
        prompting = true
        val p = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                prompting = false
                val c = result.cryptoObject?.cipher ?: run { answer(proxy, id, null, "keystore"); return }
                io.execute { try { answer(proxy, id, then(c), null) } catch (e: Exception) { answer(proxy, id, null, "keystore") } }
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) {
                prompting = false
                answer(proxy, id, null, if (code == BiometricPrompt.ERROR_NO_BIOMETRICS || code == BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL) "no_lock" else "cancelled")
            }
        })
        try {
            p.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setDescription(description).setConfirmationRequired(true)
                .setAllowedAuthenticators(BIOMETRIC_STRONG or DEVICE_CREDENTIAL).build(), BiometricPrompt.CryptoObject(cipher))
        } catch (e: Exception) { prompting = false; answer(proxy, id, null, "keystore") }
    }

    // Google's code scanner (Play services) handles the camera: the app has no camera permission and gets the text.
    private fun scan(proxy: JavaScriptReplyProxy, id: Int) {
        val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).enableAutoZoom().build()
        GmsBarcodeScanning.getClient(this, options).startScan()
            .addOnSuccessListener { b -> if (b.rawValue == null) answer(proxy, id, null, "cancelled") else answer(proxy, id, b.rawValue, null) }
            .addOnCanceledListener { answer(proxy, id, null, "cancelled") }
            .addOnFailureListener { e -> answer(proxy, id, null, if (e is MlKitException && e.errorCode == MlKitException.UNAVAILABLE) "scanner_missing" else "scanner") }
    }

    // The account service only, JSON in, the status and the text out. No Origin header: the service's origin checks
    // are for browsers.
    private fun post(proxy: JavaScriptReplyProxy, id: Int, path: String, body: String) {
        try {
            val c = URL(BuildConfig.SERVICE + path).openConnection() as HttpURLConnection
            c.requestMethod = "POST"; c.connectTimeout = 20000; c.readTimeout = 30000; c.doOutput = true; c.instanceFollowRedirects = false
            c.setRequestProperty("content-type", "application/json")
            c.outputStream.use { it.write(body.toByteArray()) }
            val status = c.responseCode
            val text = (if (status < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText(); } ?: ""
            answer(proxy, id, JSONObject().put("status", status).put("body", if (text.length > 65536) "" else text), null)
        } catch (e: Exception) { answer(proxy, id, null, "network") }
    }

    // The service's /api/health: the latest released APK, for the update notice.
    private fun health(proxy: JavaScriptReplyProxy, id: Int) {
        try {
            val c = URL(BuildConfig.SERVICE + "/api/health").openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 15000; c.instanceFollowRedirects = false
            val text = c.inputStream.bufferedReader().use { it.readText() }
            answer(proxy, id, if (c.responseCode == 200 && text.length < 16384) JSONObject(text) else null, null)
        } catch (e: Exception) { answer(proxy, id, null, "network") }
    }

    companion object {
        const val ORIGIN_HOST = "appassets.androidplatform.net"
        // What the app asks the account service: the pairing, its account from its key, the account's profile.
        val PATHS = setOf("/api/pair", "/api/lookup", "/api/profile/read")
    }
}
