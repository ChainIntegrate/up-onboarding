package it.chainintegrate.account

import android.content.Context
import android.content.pm.PackageManager
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.security.keystore.StrongBoxUnavailableException
import android.util.Base64
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec

/**
 * The phone's key (README.md, "The phone's key"), as UP Wallet for Android keeps its phone key
 * (up-wallet-android, PhoneKeyPlugin.java): a secp256k1 key made here, stored only encrypted with an AES-256-GCM key
 * of the Android Keystore (StrongBox where the phone has it). That AES key works only right after the owner's
 * fingerprint, face or PIN, once per use (a cipher bound to the prompt): every signature asks. The private key is
 * decrypted in this process only to sign, then wiped; it never reaches the app's page, which only gets the address
 * and signatures of requests built here (pairMessage, createMessage). App data is not backed up: a lost phone is
 * revoked from the extension, or with the recovery file on a new phone.
 */
class PhoneKey(private val context: Context) {
    private val prefs = context.getSharedPreferences("phonekey", Context.MODE_PRIVATE)

    fun exists(): Boolean = prefs.contains("ct") && keyStore().containsAlias(ALIAS)
    fun address(): String? = if (exists()) prefs.getString("address", null) else null

    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    /** A new Keystore key and the cipher that will encrypt the new private key, once the owner is authenticated. */
    fun encryptCipher(): Cipher {
        val ks = keyStore()
        if (ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS)
        val strongBox = context.packageManager.hasSystemFeature(PackageManager.FEATURE_STRONGBOX_KEYSTORE)
        val key = try { aesKey(strongBox) } catch (e: StrongBoxUnavailableException) { aesKey(false) }
        return Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.ENCRYPT_MODE, key) }
    }

    /** With the authenticated cipher: the private key made, encrypted, stored; its address. */
    fun create(cipher: Cipher): String {
        val priv = Secp256k1.newPrivateKey(SecureRandom())
        try {
            val address = checksum(Secp256k1.address(priv))
            val ct = cipher.doFinal(priv)
            prefs.edit().putString("ct", b64(ct)).putString("iv", b64(cipher.iv)).putString("address", address).commit()
            return address
        } finally { priv.fill(0) }
    }

    /** The cipher that decrypts the stored private key, bound to the next prompt. */
    fun decryptCipher(): Cipher {
        val key = keyStore().getKey(ALIAS, null) as SecretKey
        return Cipher.getInstance("AES/GCM/NoPadding").apply { init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, unb64(prefs.getString("iv", "")!!))) }
    }

    /** personal_sign of `message` with the authenticated cipher; the signature checked against the key's address. */
    fun signMessage(cipher: Cipher, message: String): String {
        val digest = personalDigest(message)
        val priv = cipher.doFinal(unb64(prefs.getString("ct", "")!!))
        try {
            val sig = Secp256k1.sign(priv, digest)
            if (!Secp256k1.recoverAddress(digest, sig).equals(address(), ignoreCase = true)) throw IllegalStateException("signature check")
            return hex(sig)
        } finally { priv.fill(0) }
    }

    /** A 32-byte digest signed with the authenticated cipher (the signing window's only: SignerActivity, which shows
     *  what it is first); the signature checked against the key's address. */
    fun signDigest(cipher: Cipher, digest: ByteArray): String {
        require(digest.size == 32)
        val priv = cipher.doFinal(unb64(prefs.getString("ct", "")!!))
        try {
            val sig = Secp256k1.sign(priv, digest)
            if (!Secp256k1.recoverAddress(digest, sig).equals(address(), ignoreCase = true)) throw IllegalStateException("signature check")
            return hex(sig)
        } finally { priv.fill(0) }
    }

    /** Where the Keystore key lives: "strongbox", "tee" or "software". */
    fun hardware(): String? = try {
        val k = keyStore().getKey(ALIAS, null) as SecretKey
        val info = SecretKeyFactory.getInstance(k.algorithm, "AndroidKeyStore").getKeySpec(k, KeyInfo::class.java) as KeyInfo
        if (android.os.Build.VERSION.SDK_INT >= 31) when (info.securityLevel) {
            KeyProperties.SECURITY_LEVEL_STRONGBOX -> "strongbox"
            KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT -> "tee"
            else -> "software"
        } else @Suppress("DEPRECATION") if (info.isInsideSecureHardware) "tee" else "software"
    } catch (e: Exception) { null }

    private fun aesKey(strongBox: Boolean): SecretKey {
        val spec = KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setRandomizedEncryptionRequired(true)
            .setUserAuthenticationRequired(true)
            // 0 seconds: once per use, bound to the prompt's cipher.
            .setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG or KeyProperties.AUTH_DEVICE_CREDENTIAL)
            // A new fingerprint added later does not lock the owner out (the screen lock guards adding one); removing
            // the screen lock does (the key is invalidated: revoke it from the extension, make a new one).
            .setInvalidatedByBiometricEnrollment(false)
            .setIsStrongBoxBacked(strongBox)
            .build()
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply { init(spec) }.generateKey()
    }

    companion object {
        private const val ALIAS = "chainintegrate-account-phonekey-v1"
        private val ID = Regex("^0x[0-9a-f]{64}$")
        private val ADDRESS = Regex("^0x[0-9a-fA-F]{40}$")

        /** What the phone signs to answer a pairing: shared/pair.js answerMessage(id, address), built here. */
        fun pairMessage(id: String, address: String): String {
            require(ID.matches(id) && ADDRESS.matches(address))
            return "ChainIntegrate Account: add this phone\nPairing: $id\nKey: ${checksum(address)}"
        }
        /** What the phone signs to ask for a new account: shared/request.js signingMessage, built here from the request's hash. */
        fun createMessage(hash: String): String {
            require(ID.matches(hash))
            return "ChainIntegrate account request\n$hash"
        }
        fun isAddress(a: String) = ADDRESS.matches(a)

        /** EIP-191 personal_sign digest. */
        fun personalDigest(message: String): ByteArray {
            val m = message.toByteArray(Charsets.UTF_8)
            return Secp256k1.keccak256("\u0019Ethereum Signed Message:\n${m.size}".toByteArray(Charsets.UTF_8) + m)
        }

        /** EIP-55 mixed-case address. */
        fun checksum(address: String): String {
            val lower = address.lowercase().removePrefix("0x")
            val h = hex(Secp256k1.keccak256(lower.toByteArray(Charsets.US_ASCII))).removePrefix("0x")
            return "0x" + lower.mapIndexed { i, c -> if (c in 'a'..'f' && h[i].digitToInt(16) >= 8) c.uppercaseChar() else c }.joinToString("")
        }

        fun hex(b: ByteArray) = "0x" + b.joinToString("") { "%02x".format(it.toInt() and 0xff) }
        private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)
        private fun unb64(s: String) = Base64.decode(s, Base64.NO_WRAP)
    }
}
