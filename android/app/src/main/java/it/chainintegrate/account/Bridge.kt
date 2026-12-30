package it.chainintegrate.account

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.appcompat.app.AlertDialog
import androidx.webkit.JavaScriptReplyProxy
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * What every page of the app may ask the native side ("Native" channel, the app's own origin only), shared by the
 * home (MainActivity) and the engine of a project's site (SiteActivity):
 *   status                 { exists, address, hardware }: the phone's key (PhoneKey), no prompt
 *   post { path, body }    the account service, BuildConfig.SERVICE + one of PATHS only
 *   rpc { method, params } a reading of the network: the service's /api/rpc (ChainIntegrate's node, whose address and
 *                          key stay on the server); LUKSO's public node when the service does not answer, after it
 *                          said it is on LUKSO (eth_chainId). The service and the engine let only reads pass.
 *   get / set { key, value }   the app's private store (not backed up)
 *   confirm { title, text, ok, cancel }   a native yes/no the page cannot answer itself
 *   info                   { version, store, model }
 *   openUrl { url }        an https link in the phone's browser
 * Messages: { id, method, args } → { id, ok: true, result } or { id, ok: false, error }.
 */
class Bridge(private val activity: androidx.appcompat.app.AppCompatActivity, private val extraPaths: Set<String> = emptySet()) {
    val key = PhoneKey(activity)
    val io = Executors.newCachedThreadPool()

    fun answer(proxy: JavaScriptReplyProxy, id: Int, result: Any?, error: String?) {
        val o = JSONObject().put("id", id).put("ok", error == null)
        if (error != null) o.put("error", error) else o.put("result", result ?: JSONObject.NULL)
        activity.runOnUiThread { proxy.postMessage(o.toString()) }
    }

    /** True when the method is one of these, answered. */
    fun handle(proxy: JavaScriptReplyProxy, id: Int, method: String, args: JSONObject): Boolean {
        when (method) {
            "status" -> answer(proxy, id, JSONObject().put("exists", key.exists()).put("address", key.address() ?: JSONObject.NULL).put("hardware", key.hardware() ?: JSONObject.NULL), null)
            "post" -> {
                val path = args.optString("path")
                if (path !in PATHS && path !in extraPaths) answer(proxy, id, null, "bad_path")
                else io.execute { post(proxy, id, path, args.optString("body")) }
            }
            "rpc" -> io.execute { rpc(proxy, id, args.optString("method"), args.optJSONArray("params") ?: JSONArray()) }
            "get" -> answer(proxy, id, store().getString(args.optString("key"), null), null)
            "set" -> {
                val k = args.optString("key")
                if (args.isNull("value")) store().edit().remove(k).apply() else store().edit().putString(k, args.optString("value")).apply()
                answer(proxy, id, true, null)
            }
            "confirm" -> activity.runOnUiThread {
                var answered = false
                AlertDialog.Builder(activity)
                    .setTitle(args.optString("title").take(120))
                    .setMessage(args.optString("text").take(600))
                    .setNegativeButton(args.optString("cancel").take(30)) { _, _ -> answered = true; answer(proxy, id, false, null) }
                    .setPositiveButton(args.optString("ok").take(30)) { _, _ -> answered = true; answer(proxy, id, true, null) }
                    .setOnDismissListener { if (!answered) answer(proxy, id, false, null) }
                    .show()
            }
            // store: installed by Google Play, which updates the app itself (the page shows no update notice then).
            "info" -> answer(proxy, id, JSONObject().put("version", BuildConfig.VERSION_NAME).put("store", fromPlay()).put("model", android.os.Build.MODEL ?: ""), null)
            "openUrl" -> {
                val u = Uri.parse(args.optString("url"))
                if (u.scheme == "https") activity.startActivity(Intent(Intent.ACTION_VIEW, u))
                answer(proxy, id, true, null)
            }
            else -> return false
        }
        return true
    }

    private fun store() = activity.getSharedPreferences("store", Context.MODE_PRIVATE)
    // Installed by Google Play: the Play Store updates the app (its policy allows no other way for an app it installed).
    private fun fromPlay(): Boolean = try {
        activity.packageManager.getInstallSourceInfo(activity.packageName).installingPackageName == "com.android.vending"
    } catch (e: Exception) { false }

    // The system prompt (fingerprint, face or the screen lock's PIN), bound to the cipher: the Keystore releases the
    // AES key for this one operation only after it succeeds. One prompt at a time.
    private var prompting = false
    fun prompt(proxy: JavaScriptReplyProxy, id: Int, cipher: javax.crypto.Cipher, title: String, description: String, then: (javax.crypto.Cipher) -> Any) {
        if (!(activity.getSystemService(Context.KEYGUARD_SERVICE) as android.app.KeyguardManager).isDeviceSecure) { answer(proxy, id, null, "no_lock"); return }
        if (prompting) { answer(proxy, id, null, "busy"); return }
        prompting = true
        val p = androidx.biometric.BiometricPrompt(activity, androidx.core.content.ContextCompat.getMainExecutor(activity), object : androidx.biometric.BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(result: androidx.biometric.BiometricPrompt.AuthenticationResult) {
                prompting = false
                val c = result.cryptoObject?.cipher ?: run { answer(proxy, id, null, "keystore"); return }
                io.execute { try { answer(proxy, id, then(c), null) } catch (e: Exception) { answer(proxy, id, null, "keystore") } }
            }
            override fun onAuthenticationError(code: Int, msg: CharSequence) {
                prompting = false
                answer(proxy, id, null, if (code == androidx.biometric.BiometricPrompt.ERROR_NO_BIOMETRICS || code == androidx.biometric.BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL) "no_lock" else "cancelled")
            }
        })
        try {
            p.authenticate(androidx.biometric.BiometricPrompt.PromptInfo.Builder().setTitle(title.take(60)).setDescription(description.take(300)).setConfirmationRequired(true)
                .setAllowedAuthenticators(androidx.biometric.BiometricManager.Authenticators.BIOMETRIC_STRONG or androidx.biometric.BiometricManager.Authenticators.DEVICE_CREDENTIAL).build(),
                androidx.biometric.BiometricPrompt.CryptoObject(cipher))
        } catch (e: Exception) { prompting = false; answer(proxy, id, null, "keystore") }
    }

    /** The cipher that opens the phone's key, or the error to answer. */
    fun decryptCipherOr(proxy: JavaScriptReplyProxy, id: Int): javax.crypto.Cipher? = try { key.decryptCipher() }
        catch (e: android.security.keystore.KeyPermanentlyInvalidatedException) { answer(proxy, id, null, "invalidated"); null }
        catch (e: Exception) { answer(proxy, id, null, "keystore"); null }

    // The account service only, JSON in, the status and the text out. No Origin header: the service's origin checks
    // are for browsers.
    private fun post(proxy: JavaScriptReplyProxy, id: Int, path: String, body: String) {
        try {
            // Creating an account, or writing on it, waits for the network: minutes, not seconds.
            val r = send(BuildConfig.SERVICE + path, body, appHeader = false, readTimeout = if (path in SLOW) 300000 else 30000)
            answer(proxy, id, JSONObject().put("status", r.first).put("body", r.second), null)
        } catch (e: Exception) { answer(proxy, id, null, "network") }
    }

    private fun rpc(proxy: JavaScriptReplyProxy, id: Int, method: String, params: JSONArray) {
        // Readings only, here too (the engine and the service check the same): nothing else reaches a node, LUKSO's
        // public one included.
        if (method !in READ) { answer(proxy, id, JSONObject().put("error", JSONObject().put("code", 4200).put("message", "Not a reading.")), null); return }
        val body = JSONObject().put("jsonrpc", "2.0").put("id", 1).put("method", method).put("params", params).toString()
        val parsed = try {
            val r = send(BuildConfig.SERVICE + "/api/rpc", body, appHeader = true)
            if (r.first >= 500) null else JSONObject(r.second)
        } catch (e: Exception) { null }
        val out = parsed ?: try { if (luksoChecked()) JSONObject(send(LUKSO_PUBLIC, body, appHeader = false).second) else null } catch (e: Exception) { null }
        if (out == null) { answer(proxy, id, null, "network"); return }
        // The node's answer (a result or its JSON-RPC error), or the service's refusal ({ error: "not_allowed", reason }).
        val res = JSONObject()
        val e = out.opt("error")
        if (out.has("result")) res.put("result", out.get("result"))
        else if (e is JSONObject) res.put("error", JSONObject().put("code", e.optInt("code", -32603)).put("message", e.optString("message", "error").take(300)).apply { if (e.has("data")) put("data", e.get("data")) })
        else if (e is String) res.put("error", JSONObject().put("code", 4100).put("message", "Not allowed by ChainIntegrate Account (${out.optString("reason", e).take(60)})."))
        else { answer(proxy, id, null, "network"); return }
        answer(proxy, id, res, null)
    }

    // LUKSO's public node is used only after it said, itself, that it is on LUKSO (asked again every 10 minutes).
    @Volatile private var luksoAt = 0L
    private fun luksoChecked(): Boolean {
        if (System.currentTimeMillis() - luksoAt < 600000) return true
        val r = JSONObject(send(LUKSO_PUBLIC, JSONObject().put("jsonrpc", "2.0").put("id", 1).put("method", "eth_chainId").put("params", JSONArray()).toString(), appHeader = false).second)
        return if (r.optString("result") == "0x2a") { luksoAt = System.currentTimeMillis(); true } else false
    }

    private fun send(url: String, body: String, appHeader: Boolean, readTimeout: Int = 30000): Pair<Int, String> {
        val c = URL(url).openConnection() as HttpURLConnection
        c.requestMethod = "POST"; c.connectTimeout = 20000; c.readTimeout = readTimeout; c.doOutput = true; c.instanceFollowRedirects = false
        c.setRequestProperty("content-type", "application/json")
        if (appHeader) c.setRequestProperty("x-chainintegrate-client", "android")
        c.outputStream.use { it.write(body.toByteArray()) }
        val status = c.responseCode
        val text = (if (status < 400) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
        return status to (if (text.length > 1_000_000) "" else text)
    }

    companion object {
        // What the app asks the account service (besides /api/rpc): the pairing, its account from its key, the
        // account's profile.
        val PATHS = setOf("/api/pair", "/api/lookup", "/api/profile/read")
        private val SLOW = setOf("/api/create", "/api/relay", "/api/profile")
        const val LUKSO_PUBLIC = "https://rpc.mainnet.lukso.network"
        val READ = setOf("eth_chainId", "eth_blockNumber", "eth_call", "eth_estimateGas", "eth_gasPrice", "eth_feeHistory", "eth_maxPriorityFeePerGas",
            "eth_getBalance", "eth_getCode", "eth_getStorageAt", "eth_getTransactionCount", "eth_getTransactionByHash", "eth_getTransactionReceipt",
            "eth_getBlockByNumber", "eth_getBlockByHash", "eth_getLogs")
        const val ORIGIN_HOST = "appassets.androidplatform.net"
    }
}
