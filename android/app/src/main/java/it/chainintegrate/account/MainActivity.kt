package it.chainintegrate.account

import android.annotation.SuppressLint
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Bundle
import android.util.Base64
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebViewFeature
import com.google.mlkit.common.MlKitException
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

/**
 * The app's home: a web page from the app's own files (assets/www/index.html at
 * https://appassets.androidplatform.net/assets/www/). Besides what every page may ask (Bridge), this one asks:
 *   create { lang }        the phone's key made, after the owner's fingerprint, face or PIN → its address
 *   signPair { id, account, lang }   the pairing's answer (PhoneKey.pairMessage), built and signed here after the
 *                          prompt, which names the account → the signature. The page never has a digest signed.
 *   signCreate { hash, name, lang }   the request of a new account (PhoneKey.createMessage), built and signed here
 *                          after the prompt, which names the account → the signature
 *   saveFile { name, text }   the recovery file (already encrypted by the page) written where the owner chooses, in
 *                          Android's "save" screen → the text read back from there
 *   openFile               the text of a file the owner chooses, in Android's "open" screen (at most 64 KB)
 *   pickImage              a picture the owner chooses, in Android's photo picker (no permission), made small here →
 *                          { dataUrl, w, h }
 *   addRecovery { account, address, chainId, network }   the signing window with a new recovery file's key (its
 *                          address) to authorize → its answer
 *   closeAccount { account, chainId, network }   the signing window (SignerActivity) with the account's deletion →
 *                          its answer
 *   removeDevice { account, address, … }, setName { account, name, … }, setProfile { account, … }   the same window
 *                          with a device to revoke, this phone's new name, the profile's change (kept by the page in the
 *                          store, "profileEdit": a picture is too large for an Intent)
 *   scan                   a QR's text, by Google's code scanner (no camera permission for the app)
 *   health                 the service's /api/health (the latest released APK, for the update notice)
 *   openSite { name, url, origins }   a project's site in the app (SiteActivity)
 */
class MainActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var bridge: Bridge

    // Android's own screens (save, open, photo picker) and the signing window: one at a time, answered to the page.
    private var waiting: Pair<JavaScriptReplyProxy, Int>? = null
    private var toSave: String? = null
    private fun begin(proxy: JavaScriptReplyProxy, id: Int): Boolean {
        if (waiting != null) { bridge.answer(proxy, id, null, "busy"); return false }
        waiting = proxy to id
        return true
    }
    private fun ended(work: (() -> Any)?) {
        val (proxy, id) = waiting ?: return
        waiting = null
        if (work == null) { bridge.answer(proxy, id, null, "cancelled"); return }
        bridge.io.execute { try { bridge.answer(proxy, id, work(), null) } catch (e: Exception) { bridge.answer(proxy, id, null, "file") } }
    }
    private val saver = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val text = toSave; toSave = null
        ended(if (uri == null || text == null) null else ({
            (contentResolver.openOutputStream(uri, "wt") ?: throw IllegalStateException("write")).use { it.write(text.toByteArray(Charsets.UTF_8)) }
            readText(uri)
        }))
    }
    private val opener = registerForActivityResult(ActivityResultContracts.OpenDocument()) { uri -> ended(if (uri == null) null else ({ readText(uri) })) }
    private val pictures = registerForActivityResult(ActivityResultContracts.PickVisualMedia()) { uri -> ended(if (uri == null) null else ({ smallPicture(uri) })) }
    private val signer = registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val a = r.data?.getStringExtra("answer")
        ended(if (a == null) null else ({ JSONObject(a) }))
    }

    private fun readText(uri: Uri): String {
        val out = java.io.ByteArrayOutputStream()
        (contentResolver.openInputStream(uri) ?: throw IllegalStateException("read")).use { s ->
            val b = ByteArray(8192)
            while (true) { val n = s.read(b); if (n < 0) break; out.write(b, 0, n); if (out.size() > MAX_FILE) throw IllegalStateException("too large") }
        }
        return out.toString("UTF-8")
    }

    // At most 512 pixels, turned as the photo says, and smaller until it is under the 200 KB the service shows (its
    // CARD_MAX); PNG when it has transparent pixels (a logo), else JPEG.
    private fun smallPicture(uri: Uri): JSONObject {
        val bmp = ImageDecoder.decodeBitmap(ImageDecoder.createSource(contentResolver, uri)) { d, info, _ ->
            val k = minOf(1.0, 512.0 / maxOf(info.size.width, info.size.height))
            d.setTargetSize(maxOf(1, (info.size.width * k).toInt()), maxOf(1, (info.size.height * k).toInt()))
            d.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
        }
        val png = transparent(bmp)
        var pic = bmp
        while (true) {
            val out = java.io.ByteArrayOutputStream()
            pic.compress(if (png) Bitmap.CompressFormat.PNG else Bitmap.CompressFormat.JPEG, 88, out)
            if (out.size() <= MAX_PICTURE || maxOf(pic.width, pic.height) < 64)
                return JSONObject().put("dataUrl", "data:image/${if (png) "png" else "jpeg"};base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)).put("w", pic.width).put("h", pic.height)
            pic = Bitmap.createScaledBitmap(pic, maxOf(1, (pic.width * 0.85).toInt()), maxOf(1, (pic.height * 0.85).toInt()), true)
        }
    }
    private fun transparent(b: Bitmap): Boolean {
        if (!b.hasAlpha()) return false
        val px = IntArray(b.width * b.height)
        b.getPixels(px, 0, b.width, 0, 0, b.width, b.height)
        return px.any { it ushr 24 != 255 }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // The home asks for a new account, and with the recovery key authorizes this phone: the relay's paths too.
        bridge = Bridge(this, setOf("/api/create", "/api/relay/nonce", "/api/relay"))
        CieFile.recent(this) // an old signed file left there is deleted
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
            // The page goes back a screen of its own when there is one, else the app closes.
            override fun handleOnBackPressed() { web.evaluateJavascript("!!(window.appBack && window.appBack())") { r -> if (r != "true") finish() } }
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
                bridge.prompt(proxy, id, cipher,
                    if (it) "Crea la chiave di questo telefono" else "Create this phone's key",
                    if (it) "La chiave resta nel telefono, protetta dalla tua impronta, dal volto o dal PIN." else "The key stays in the phone, guarded by your fingerprint, face or PIN.") { c -> key.create(c) }
            }
            "signPair" -> {
                val pairId = args.optString("id"); val account = args.optString("account")
                val address = key.address()
                if (address == null) { bridge.answer(proxy, id, null, "no_key"); return }
                val message = try { PhoneKey.pairMessage(pairId, address) } catch (e: Exception) { bridge.answer(proxy, id, null, "bad_request"); return }
                if (!PhoneKey.isAddress(account)) { bridge.answer(proxy, id, null, "bad_request"); return }
                val cipher = bridge.decryptCipherOr(proxy, id) ?: return
                val acc = PhoneKey.checksum(account)
                bridge.prompt(proxy, id, cipher,
                    if (it) "Collega questo telefono" else "Link this phone",
                    if (it) "Collega questo telefono all'account $acc. Conferma solo se l'hai chiesto tu dall'estensione sul tuo computer."
                    else "Link this phone to the account $acc. Confirm only if you asked for it from the extension on your computer.") { c -> key.signMessage(c, message) }
            }
            "signCreate" -> {
                if (key.address() == null) { bridge.answer(proxy, id, null, "no_key"); return }
                val message = try { PhoneKey.createMessage(args.optString("hash")) } catch (e: Exception) { bridge.answer(proxy, id, null, "bad_request"); return }
                val name = args.optString("name").take(40)
                val cipher = bridge.decryptCipherOr(proxy, id) ?: return
                bridge.prompt(proxy, id, cipher,
                    if (it) "Crea il tuo account" else "Create your account",
                    if (it) "Crea l'account $name con questo telefono." else "Create the account $name with this phone.") { c -> key.signMessage(c, message) }
            }
            "saveFile" -> {
                val text = args.optString("text")
                if (!FILE_NAME.matches(args.optString("name")) || text.isEmpty() || text.length > MAX_FILE) { bridge.answer(proxy, id, null, "bad_request"); return }
                launch(proxy, id) { toSave = text; saver.launch(args.optString("name")) }
            }
            "openFile" -> launch(proxy, id) { opener.launch(arrayOf("*/*")) }
            "pickImage" -> launch(proxy, id) { pictures.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }
            "closeAccount", "addRecovery", "removeDevice", "setName", "setProfile" -> {
                val account = args.optString("account"); val address = args.optString("address")
                if (!PhoneKey.isAddress(account) || ((method == "addRecovery" || method == "removeDevice") && !PhoneKey.isAddress(address))) { bridge.answer(proxy, id, null, "bad_request"); return }
                // "internal" is written only here: the sites' requests (SiteActivity) never carry it.
                val request = JSONObject().put("internal", method).put("account", account).put("address", address).put("name", args.optString("name").take(64)).put("chainId", args.optInt("chainId")).put("network", args.optString("network")).put("lang", args.optString("lang"))
                launch(proxy, id) { signer.launch(Intent(this, SignerActivity::class.java).putExtra("request", request.toString())) }
            }
            "scan" -> scan(proxy, id)
            "health" -> bridge.io.execute { health(proxy, id) }
            "openSite" -> {
                // The catalog's sites only (the home page lists them from shared/catalog.js): https, ChainIntegrate's and SITE's others.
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

    // One of Android's screens opened; a phone without it (no file app) answers "file".
    private fun launch(proxy: JavaScriptReplyProxy, id: Int, open: () -> Unit) = runOnUiThread {
        if (begin(proxy, id)) try { open() } catch (e: Exception) { waiting = null; toSave = null; bridge.answer(proxy, id, null, "file") }
    }

    // Google's code scanner (Play services) handles the camera: the app has no camera permission and gets the text.
    private fun scan(proxy: JavaScriptReplyProxy, id: Int) {
        val options = GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).enableAutoZoom().build()
        GmsBarcodeScanning.getClient(this, options).startScan()
            .addOnSuccessListener { b -> if (b.rawValue == null) bridge.answer(proxy, id, null, "cancelled") else bridge.answer(proxy, id, b.rawValue, null) }
            .addOnCanceledListener { bridge.answer(proxy, id, null, "cancelled") }
            .addOnFailureListener { e -> bridge.answer(proxy, id, null, if (e is MlKitException && e.errorCode == MlKitException.UNAVAILABLE) "scanner_missing" else "scanner") }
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
        private const val MAX_FILE = 65536
        private const val MAX_PICTURE = 200 * 1024
        private val FILE_NAME = Regex("^[\\w.-]{1,120}\\.json$")
        // ChainIntegrate's sites, and the exact host of each other site in the catalog.
        private val SITE = Regex("^https://([a-z0-9.-]+\\.chainintegrate\\.it|area\\.birra20ventifidelity\\.it)$")
    }
}
