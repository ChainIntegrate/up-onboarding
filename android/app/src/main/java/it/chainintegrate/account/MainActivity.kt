package it.chainintegrate.account

import android.annotation.SuppressLint
import android.app.KeyguardManager
import android.content.Intent
import android.os.Bundle
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG
import androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewFeature
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import javax.crypto.Cipher

/**
 * The app's home: a web page from the app's own files (assets/www/index.html at
 * https://appassets.androidplatform.net/assets/www/). Besides what every page may ask (Bridge), this one asks:
 *   create { lang }        the phone's key made, after the owner's fingerprint, face or PIN → its address
 *   signPair { id, account, lang }   the pairing's answer (PhoneKey.pairMessage), built and signed here after the
 *                          prompt, which names the account → the signature. The page never has a digest signed.
 *   scan                   a QR's text, by Google's code scanner (no camera permission for the app)
 *   health                 the service's /api/health (the latest released APK, for the update notice)
 *   openSite { name, url, origins }   a project's site in the app (SiteActivity)
 *   update { url, sha256 } the announced APK (this repository's releases only) downloaded, its SHA-256 checked against
 *                          the one the service published, then given to Android's installer, which installs it over
 *                          this version only if it is signed with the same key (the phone's key stays)
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var bridge: Bridge
    private var prompting = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = Bridge(this)
        web = Pages.appWebView(this)
        // A WebView ignores its own padding: a container keeps it clear of the system bars.
        val root = android.widget.FrameLayout(this).apply { setBackgroundColor(android.graphics.Color.parseColor("#10161d")); addView(web) }
        setContentView(root)
        Pages.keepClearOfBars(root)
        if (!Pages.supported()) {
            web.loadData("<p>Aggiorna Android System WebView dal Play Store. / Update Android System WebView from the Play Store.</p>", "text/html", "utf-8")
            return
        }
        Pages.listen(web) { proxy, id, method, args -> if (!bridge.handle(proxy, id, method, args)) handle(proxy, id, method, args) }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { if (web.canGoBack()) web.goBack() else finish() }
        })
        web.loadUrl(Pages.page("index.html"))
    }

    private fun handle(proxy: JavaScriptReplyProxy, id: Int, method: String, args: JSONObject) {
        val it = args.optString("lang") == "it"
        val key = bridge.key
        when (method) {
            "create" -> {
                if (key.exists()) { bridge.answer(proxy, id, null, "exists"); return }
                val cipher = try { key.encryptCipher() } catch (e: Exception) { bridge.answer(proxy, id, null, "keystore"); return }
                prompt(proxy, id, cipher,
                    if (it) "Crea la chiave di questo telefono" else "Create this phone's key",
                    if (it) "La chiave resta nel telefono, protetta dalla tua impronta, dal volto o dal PIN." else "The key stays in the phone, guarded by your fingerprint, face or PIN.") { c -> key.create(c) }
            }
            "signPair" -> {
                val pairId = args.optString("id"); val account = args.optString("account")
                val address = key.address()
                if (address == null) { bridge.answer(proxy, id, null, "no_key"); return }
                val message = try { PhoneKey.pairMessage(pairId, address) } catch (e: Exception) { bridge.answer(proxy, id, null, "bad_request"); return }
                if (!PhoneKey.isAddress(account)) { bridge.answer(proxy, id, null, "bad_request"); return }
                val cipher = try { key.decryptCipher() } catch (e: KeyPermanentlyInvalidatedException) { bridge.answer(proxy, id, null, "invalidated"); return }
                    catch (e: Exception) { bridge.answer(proxy, id, null, "keystore"); return }
                val acc = PhoneKey.checksum(account)
                prompt(proxy, id, cipher,
                    if (it) "Collega questo telefono" else "Link this phone",
                    if (it) "Collega questo telefono all'account $acc. Conferma solo se l'hai chiesto tu dall'estensione sul tuo computer."
                    else "Link this phone to the account $acc. Confirm only if you asked for it from the extension on your computer.") { c -> key.signMessage(c, message) }
            }
            "scan" -> scan(proxy, id)
            "health" -> bridge.io.execute { health(proxy, id) }
            "update" -> {
                val url = args.optString("url"); val sha = args.optString("sha256")
                if (!UPDATE.matches(url) || !Regex("^[0-9a-f]{64}$").matches(sha)) { bridge.answer(proxy, id, null, "bad_request"); return }
                bridge.io.execute { update(proxy, id, url, sha) }
            }
            "openSite" -> {
                // The catalog's sites only (the home page lists them from shared/catalog.js): https, ChainIntegrate's.
                val url = args.optString("url")
                val origins = args.optJSONArray("origins")
                val list = (0 until (origins?.length() ?: 0)).map { i -> origins!!.optString(i) }.filter { o -> SITE.matches(o) }
                if (list.none { o -> url.startsWith("$o/") }) { bridge.answer(proxy, id, null, "bad_request"); return }
                startActivity(Intent(this, SiteActivity::class.java).putExtra("url", url).putExtra("name", args.optString("name").take(60)).putExtra("origins", list.toTypedArray()))
                bridge.answer(proxy, id, true, null)
            }
            else -> bridge.answer(proxy, id, null, "unknown_method")
        }
    }

    // The system prompt (fingerprint, face or the screen lock's PIN), bound to the cipher: the Keystore releases the
    // AES key for this one operation only after it succeeds. One prompt at a time.
    private fun prompt(proxy: JavaScriptReplyProxy, id: Int, cipher: Cipher, title: String, description: String, then: (Cipher) -> String) {
        if (!(getSystemService(KEYGUARD_SERVICE) as KeyguardManager).isDeviceSecure) { bridge.answer(proxy, id, null, "no_lock"); return }
        if (prompting) { bridge.answer(proxy, id, null, "busy"); return }
        prompting = true
        val p = BiometricPrompt(this, ContextCompat.getMainExecutor(this), object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: BiometricPrompt.AuthenticationResult) {
                prompting = false
                val c = result.cryptoObject?.cipher ?: run { bridge.answer(proxy, id, null, "keystore"); return }
                bridge.io.execute { try { bridge.answer(proxy, id, then(c), null) } catch (e: Exception) { bridge.answer(proxy, id, null, "keystore") } }
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) {
                prompting = false
                bridge.answer(proxy, id, null, if (code == BiometricPrompt.ERROR_NO_BIOMETRICS || code == BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL) "no_lock" else "cancelled")
            }
        })
        try {
            p.authenticate(BiometricPrompt.PromptInfo.Builder().setTitle(title).setDescription(description).setConfirmationRequired(true)
                .setAllowedAuthenticators(BIOMETRIC_STRONG or DEVICE_CREDENTIAL).build(), BiometricPrompt.CryptoObject(cipher))
        } catch (e: Exception) { prompting = false; bridge.answer(proxy, id, null, "keystore") }
    }

    // Google's code scanner (Play services) handles the camera: the app has no camera permission and gets the text.
    private fun scan(proxy: JavaScriptReplyProxy, id: Int) {
        val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).enableAutoZoom().build()
        GmsBarcodeScanning.getClient(this, options).startScan()
            .addOnSuccessListener { b -> if (b.rawValue == null) bridge.answer(proxy, id, null, "cancelled") else bridge.answer(proxy, id, b.rawValue, null) }
            .addOnCanceledListener { bridge.answer(proxy, id, null, "cancelled") }
            .addOnFailureListener { e -> bridge.answer(proxy, id, null, if (e is MlKitException && e.errorCode == MlKitException.UNAVAILABLE) "scanner_missing" else "scanner") }
    }

    private fun update(proxy: JavaScriptReplyProxy, id: Int, url: String, sha: String) {
        val dir = java.io.File(cacheDir, "updates").apply { mkdirs(); listFiles()?.forEach { it.delete() } }
        val file = java.io.File(dir, "update.apk")
        try {
            val c = URL(url).openConnection() as HttpURLConnection
            c.connectTimeout = 20000; c.readTimeout = 60000
            if (c.responseCode != 200 || !c.url.protocol.equals("https")) { bridge.answer(proxy, id, null, "network"); return }
            val md = java.security.MessageDigest.getInstance("SHA-256")
            var total = 0L
            c.inputStream.use { input -> file.outputStream().use { out ->
                val buf = ByteArray(65536)
                while (true) { val n = input.read(buf); if (n < 0) break; total += n; if (total > 100L * 1024 * 1024) throw IllegalStateException("too large"); md.update(buf, 0, n); out.write(buf, 0, n) }
            } }
            if (PhoneKey.hex(md.digest()) != "0x$sha") { file.delete(); bridge.answer(proxy, id, null, "update_mismatch"); return }
        } catch (e: Exception) { file.delete(); bridge.answer(proxy, id, null, "network"); return }
        runOnUiThread {
            val uri = androidx.core.content.FileProvider.getUriForFile(this, "it.chainintegrate.account.updates", file)
            startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION))
            bridge.answer(proxy, id, true, null)
        }
    }

    // The service's /api/health: the latest released APK, for the update notice.
    private fun health(proxy: JavaScriptReplyProxy, id: Int) {
        try {
            val c = URL(BuildConfig.SERVICE + "/api/health").openConnection() as HttpURLConnection
            c.connectTimeout = 15000; c.readTimeout = 15000; c.instanceFollowRedirects = false
            val text = c.inputStream.bufferedReader().use { it.readText() }
            bridge.answer(proxy, id, if (c.responseCode == 200 && text.length < 16384) JSONObject(text) else null, null)
        } catch (e: Exception) { bridge.answer(proxy, id, null, "network") }
    }

    companion object {
        private val SITE = Regex("^https://[a-z0-9.-]+\\.chainintegrate\\.it$")
        private val UPDATE = Regex("^https://github\\.com/ChainIntegrate/up-onboarding/releases/download/android-v[0-9.]+/chainintegrate-account-[0-9.]+\\.apk$")
    }
}
