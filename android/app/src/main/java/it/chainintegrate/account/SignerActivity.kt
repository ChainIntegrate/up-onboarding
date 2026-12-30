package it.chainintegrate.account

import android.content.Intent
import android.os.Bundle
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import org.json.JSONObject

/**
 * The signing window (README.md), as the extension's confirmation window and UP Wallet's SignerActivity: a screen of its
 * own over the site, showing only the app's page assets/www/signer.html, which describes the request again from the
 * catalog (shared/catalog.js, the extension's words and rules), checks it on the network (the car is yours, the 10-car
 * limit, a project's administrator-only requests) and, after "Confirm", has the phone's key sign. Only this screen may
 * have a 32-byte digest signed ("signDigest"): the home and the sites cannot. Operations go through the account
 * service's relay.
 * The account's deletion comes here too, from the home (MainActivity "closeAccount"): { internal: "closeAccount", … },
 * and so do a new recovery file's key (internal: "addRecovery"), a device revoked ("removeDevice"), this phone's name
 * ("setName") and the profile's change ("setProfile").
 * Extra "request": { origin, method, params, project, account, chainId, network }. Result: "answer", the JSON
 * { result } or { error }; closed without one: the site hears "cancelled" (SiteActivity).
 */
class SignerActivity : AppCompatActivity() {
    private lateinit var web: WebView
    private lateinit var bridge: Bridge
    private var answered = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        bridge = Bridge(this, setOf("/api/relay/nonce", "/api/relay", "/api/profile"))
        val request = intent.getStringExtra("request")
        if (request == null || !Pages.supported()) { finish(); return }
        web = Pages.appWebView(this)
        val root = android.widget.FrameLayout(this).apply { setBackgroundColor(android.graphics.Color.parseColor("#10161d")); addView(web) }
        setContentView(root)
        Pages.keepClearOfBars(root)
        Pages.listen(web) { proxy, id, method, args ->
            when (method) {
                "request" -> bridge.answer(proxy, id, JSONObject(request), null)
                "signDigest" -> {
                    val digest = args.optString("digest")
                    if (!Regex("^0x[0-9a-f]{64}$").matches(digest)) { bridge.answer(proxy, id, null, "bad_request"); return@listen }
                    val cipher = bridge.decryptCipherOr(proxy, id) ?: return@listen
                    val bytes = ByteArray(32) { i -> digest.substring(2 + 2 * i, 4 + 2 * i).toInt(16).toByte() }
                    bridge.prompt(proxy, id, cipher, args.optString("title"), args.optString("text")) { c -> bridge.key.signDigest(c, bytes) }
                }
                "answer" -> {
                    if (!answered) {
                        answered = true
                        setResult(RESULT_OK, Intent().putExtra("answer", args.toString()))
                    }
                    bridge.answer(proxy, id, true, null)
                }
                "close" -> { bridge.answer(proxy, id, true, null); finish() }
                else -> if (!bridge.handle(proxy, id, method, args)) bridge.answer(proxy, id, null, "unknown_method")
            }
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() { finish() }
        })
        web.loadUrl(Pages.page("signer.html"))
    }

    override fun onDestroy() {
        if (::web.isInitialized) web.destroy()
        super.onDestroy()
    }
}
