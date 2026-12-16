package it.chainintegrate.account

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * The secret that seals the phone's account key (README.md, "The phone's key").
 *
 * The Keystore cannot sign with secp256k1, so the account key is sealed in JavaScript (shared/keystore.js, method
 * "secret") with 32 random bytes; those bytes are kept here encrypted by an AES key that lives in the Keystore
 * (StrongBox where the phone has it), cannot be exported, and is usable only for a few seconds after the owner's
 * fingerprint, face or PIN. Off this phone the sealed key opens nowhere.
 */
class KeyVault(private val context: Context) {
    private val alias = "chainintegrate-account-secret"
    private val prefs = context.getSharedPreferences("vault", Context.MODE_PRIVATE)

    fun exists(): Boolean = prefs.contains("ct") && keyStore().containsAlias(alias)

    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun makeKey(strongBox: Boolean): SecretKey {
        val spec = KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            // Usable AUTH_SECONDS after the owner unlocked it (MainActivity asks just before).
            .setUserAuthenticationParameters(AUTH_SECONDS, KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL)
            // A new fingerprint added later does not lock the owner out (the phone's PIN still guards it).
            .setInvalidatedByBiometricEnrollment(false)
            .setIsStrongBoxBacked(strongBox)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(spec) }.generateKey()
    }

    /** A new secret (the first start): a new Keystore key, 32 random bytes encrypted by it. Base64. */
    fun create(): String {
        val ks = keyStore()
        if (ks.containsAlias(alias)) ks.deleteEntry(alias)
        val key = try { makeKey(true) } catch (e: StrongBoxUnavailableException) { makeKey(false) }
        val secret = ByteArray(32).also { SecureRandom().nextBytes(it) }
        try {
            val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key) }
            val ct = cipher.doFinal(secret)
            prefs.edit().putString("iv", b64(cipher.iv)).putString("ct", b64(ct)).apply()
            return b64(secret)
        } finally { secret.fill(0) }
    }

    /** The secret, after the owner unlocked the Keystore key. Base64. */
    fun secret(): String {
        val key = keyStore().getKey(alias, null) as SecretKey
        val iv = unb64(prefs.getString("iv", null)!!)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv)) }
        val secret = cipher.doFinal(unb64(prefs.getString("ct", null)!!))
        try { return b64(secret) } finally { secret.fill(0) }
    }

    private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)
    private fun unb64(s: String) = Base64.decode(s, Base64.NO_WRAP)

    companion object { const val AUTH_SECONDS = 15 }
}
