package it.chainintegrate.account

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

/**
 * What the phone signs, built in native code, against ethers 6.13.4 and shared/pair.js (the extension and the
 * service check the same): the EIP-55 address, the pairing's message, its personal_sign digest and signature.
 * Run by CI before the APK is built (gradle testDebugUnitTest).
 */
class PhoneKeyTest {
    private val id = "0x" + "5a".repeat(32)

    @Test fun checksumEqualsEthers() {
        assertEquals("0x2feD3EaBD5613cFa586d7c9905f93876245811De", PhoneKey.checksum("0x2fed3eabd5613cfa586d7c9905f93876245811de"))
        assertEquals("0x2feD3EaBD5613cFa586d7c9905f93876245811De", PhoneKey.checksum("0x2FED3EABD5613CFA586D7C9905F93876245811DE"))
    }

    @Test fun pairMessageEqualsSharedPairJs() {
        assertEquals("ChainIntegrate Account: add this phone\nPairing: $id\nKey: 0x2feD3EaBD5613cFa586d7c9905f93876245811De",
            PhoneKey.pairMessage(id, "0x2fed3eabd5613cfa586d7c9905f93876245811de"))
    }

    @Test fun createMessageEqualsSharedRequestJs() {
        assertEquals("ChainIntegrate account request\n$id", PhoneKey.createMessage(id))
        assertThrows(IllegalArgumentException::class.java) { PhoneKey.createMessage("$id\nmore") }
        assertThrows(IllegalArgumentException::class.java) { PhoneKey.createMessage("rossi") }
    }

    @Test fun digestAndSignatureEqualEthers() {
        val m = PhoneKey.pairMessage(id, "0x2fed3eabd5613cfa586d7c9905f93876245811de")
        val digest = PhoneKey.personalDigest(m)
        assertEquals("0x4a518643e44cad452d5b0414a89fffa1f60d999c914a9c2ccc7304da90a64d15", PhoneKey.hex(digest))
        val key = Secp256k1Test.hex("0x4c0883a69102937d6231471b5dbb6204fe5129617082792ae468d01a3f362318")
        assertEquals("0xd9548f7d999ec0a6d2e77f6de11f04e5494b7ddd6d879dce7635e03cbf19c61948762645ff52aa6a7e61aff69d3f8e2ea3f11f0175d04a3700d3ea3043deb9571c",
            PhoneKey.hex(Secp256k1.sign(key, digest)))
    }

    @Test fun refusesWhatIsNotAPairing() {
        assertThrows(IllegalArgumentException::class.java) { PhoneKey.pairMessage("0x12", "0x2fed3eabd5613cfa586d7c9905f93876245811de") }
        assertThrows(IllegalArgumentException::class.java) { PhoneKey.pairMessage(id, "0x12") }
        assertThrows(IllegalArgumentException::class.java) { PhoneKey.pairMessage(id.uppercase().replace("0X", "0x"), "0x2fed3eabd5613cfa586d7c9905f93876245811de") }
    }
}
