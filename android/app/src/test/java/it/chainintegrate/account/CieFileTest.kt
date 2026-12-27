package it.chainintegrate.account

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** What counts as a signed file coming back from CieSign (CieFile.looksSigned): the site checks the signature itself. */
class CieFileTest {
    private fun bytes(head: ByteArray, size: Int = 3000) = head + ByteArray(size - head.size)

    @Test fun derAndBase64AreSigned() {
        assertTrue(CieFile.looksSigned(bytes(byteArrayOf(0x30, 0x82.toByte()))))
        assertTrue(CieFile.looksSigned(bytes("MIIFzQYJKoZIhvcNAQcC".toByteArray())))
        assertTrue(CieFile.looksSigned(bytes("-----BEGIN PKCS7-----\n".toByteArray())))
    }

    @Test fun otherFilesAreNot() {
        assertFalse(CieFile.looksSigned(bytes("up-cie-link statement v2\n".toByteArray())))
        assertFalse(CieFile.looksSigned(bytes("%PDF-1.7".toByteArray())))
        assertFalse(CieFile.looksSigned(byteArrayOf(0x30, 0x03)))
        assertFalse(CieFile.looksSigned(bytes(byteArrayOf(0x30, 0x82.toByte()), CieFile.MAX + 1)))
        assertFalse(CieFile.looksSigned(ByteArray(0)))
    }
}
