package it.chainintegrate.account

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.FileProvider
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/**
 * The identity verification with the Italian identity card (UP CIE Link), between this app and CieSign, the app of the
 * card's issuer that signs a file with it:
 *   out   the text to sign, which the site offers as a download: saved in Download as it is (the card signs its bytes),
 *         with a name that says when, then the steps shown and CieSign opened, where the person chooses that file;
 *   back  the signed file (.p7m) shared from CieSign with this app (CieFileActivity): kept a few minutes, and put
 *         in the site's page (attach-file.js), which sends it when the person presses its button. Choosing the file by
 *         hand always remains possible.
 * The signed file holds the person's name and tax code: it stays in the app's private cache and is deleted when the
 * site it was given to is closed or asks again, when a new text is signed, and at the next start after KEEP_MS.
 */
object CieFile {
    const val HOST = "up-cie-link.chainintegrate.it"
    private const val CIESIGN = "it.ipzs.ciesign"
    const val MAX = 64 * 1024 // the site's own limit
    private const val KEEP_MS = 15 * 60000L // the text to sign is valid for 15 minutes

    fun isStatement(u: Uri) = u.scheme == "https" && u.host == HOST && u.port == -1 && Regex("^/api/statements/[0-9a-f-]{36}/file$").matches(u.path ?: "")

    /** The text to sign, read from the site and saved in Download; the name it has there. Not on the main thread. */
    fun save(context: Context, url: String, name: String): String {
        val c = URL(url).openConnection() as HttpURLConnection
        c.connectTimeout = 15000; c.readTimeout = 15000; c.instanceFollowRedirects = false
        try {
            check(c.responseCode == 200)
            val bytes = c.inputStream.use { limited(it) }
            val values = android.content.ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, name)
                put(MediaStore.Downloads.MIME_TYPE, "text/plain")
            }
            val uri = checkNotNull(context.contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values))
            checkNotNull(context.contentResolver.openOutputStream(uri)).use { it.write(bytes) }
            // Android adds " (1)" to a name already there.
            return context.contentResolver.query(uri, arrayOf(MediaStore.Downloads.DISPLAY_NAME), null, null, null)?.use { q -> if (q.moveToFirst()) q.getString(0) else null } ?: name
        } finally { c.disconnect() }
    }

    /** The name the text is saved with: CieSign lists the older files first, so it says what it is and when. */
    fun nameFor(date: Date, italian: Boolean) =
        (if (italian) "DA-FIRMARE-" else "TO-SIGN-") + SimpleDateFormat("dd-MM'${if (italian) "-ore-" else "-at-"}'HH-mm", Locale.ROOT).format(date) + ".txt"

    /** CieSign opened as from its icon: it signs only a file chosen in it (a file handed over by another app it opens
     *  but cannot sign, tried on 2026-12-28). False when it is not installed. */
    fun openCieSign(activity: AppCompatActivity): Boolean {
        val open = activity.packageManager.getLaunchIntentForPackage(CIESIGN) ?: return false
        return try { activity.startActivity(open); true } catch (e: Exception) { false }
    }
    fun installed(context: Context) = context.packageManager.getLaunchIntentForPackage(CIESIGN) != null
    const val STORE = "https://play.google.com/store/apps/details?id=$CIESIGN"

    private fun kept(context: Context) = File(File(context.cacheDir, "cie").apply { mkdirs() }, "firmato.p7m")

    /** A signed file received from another app; false when it is not one (a .p7m is DER, or its base64). */
    fun keep(context: Context, uri: Uri): Boolean {
        val bytes = try { context.contentResolver.openInputStream(uri)?.use { limited(it) } } catch (e: Exception) { null } ?: return false
        if (!looksSigned(bytes)) return false
        kept(context).writeBytes(bytes)
        return true
    }

    fun looksSigned(b: ByteArray): Boolean {
        if (b.size < 200 || b.size > MAX) return false
        if (b[0] == 0x30.toByte()) return true // a DER sequence
        val head = String(b, 0, minOf(64, b.size), Charsets.US_ASCII)
        return head.startsWith("MI") || head.startsWith("-----BEGIN ")
    }

    /** The signed file received in the last minutes, for the site; null when there is none. */
    fun recent(context: Context): File? {
        val f = kept(context)
        if (!f.exists()) return null
        if (System.currentTimeMillis() - f.lastModified() > KEEP_MS) { f.delete(); return null }
        return f
    }
    fun uriOf(context: Context, f: File): Uri = FileProvider.getUriForFile(context, context.packageName + ".cie", f)

    fun forget(context: Context) { kept(context).delete() }

    private fun limited(s: java.io.InputStream): ByteArray {
        val out = java.io.ByteArrayOutputStream(); val buf = ByteArray(8192)
        while (true) { val n = s.read(buf); if (n < 0) break; out.write(buf, 0, n); check(out.size() <= MAX) }
        return out.toByteArray()
    }
}

/** "Share" from CieSign: the signed file kept (CieFile), then this app brought back as it was left. No screen of its own. */
class CieFileActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val uri = if (intent?.action == Intent.ACTION_SEND) androidx.core.content.IntentCompat.getParcelableExtra(intent, Intent.EXTRA_STREAM, Uri::class.java) else null
        val app = applicationContext
        // Only another app's content: never a file: address, nor this app's own files.
        if (uri == null || uri.scheme != "content" || uri.authority?.startsWith(packageName) == true) { done(false); return }
        Executors.newSingleThreadExecutor().execute { val ok = CieFile.keep(app, uri); runOnUiThread { done(ok) } }
    }

    private fun done(ok: Boolean) {
        android.widget.Toast.makeText(applicationContext, getString(if (ok) R.string.cie_received else R.string.cie_not_signed), android.widget.Toast.LENGTH_LONG).show()
        if (ok) {
            // The site as it was left, on top of the app's own task; the app's home when Android had closed it.
            val main = (getSystemService(ACTIVITY_SERVICE) as ActivityManager).appTasks.firstOrNull {
                it.taskInfo?.baseActivity?.className == MainActivity::class.java.name
            }
            if (main != null) main.moveToFront() else startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }
        finish()
    }
}
