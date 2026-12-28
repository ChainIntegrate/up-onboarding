plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "it.chainintegrate.account"
    compileSdk = 36
    defaultConfig {
        applicationId = "it.chainintegrate.account"
        // Android 11: the Keystore key unlocked by fingerprint, face or the phone's PIN (README.md, "The phone's key").
        minSdk = 30
        targetSdk = 36
        versionName = "0.1.11"
        // From versionName (major * 10000 + minor * 100 + patch): it always goes up with the version, so Android
        // installs each release over the previous one (keeping the phone's key).
        versionCode = versionName!!.split(".").map { it.toInt() }.let { (a, b, c) -> a * 10000 + b * 100 + c }
        // The only service the app talks to (NativeBridge: requests anywhere else are refused).
        buildConfigField("String", "SERVICE", "\"https://account.chainintegrate.it\"")
    }
    buildFeatures { buildConfig = true }
    // The release key: only in the release job (.github/workflows/android.yml, the repository's "release"
    // environment), from its secrets; never in the repository. Debug APKs are signed with the runner's throwaway key.
    signingConfigs {
        create("release") {
            System.getenv("ANDROID_KEYSTORE")?.let { storeFile = file(it) }
            storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
            keyAlias = System.getenv("ANDROID_KEY_ALIAS")
            keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = false
            if (System.getenv("ANDROID_KEYSTORE") != null) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.webkit:webkit:1.12.1")
    // Google's code scanner (Play services): the camera is its own, the app has no camera permission (as UP Wallet).
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
    // secp256k1 for the phone's key (Secp256k1.java, from up-wallet-android).
    implementation("org.bouncycastle:bcprov-jdk18on:1.78.1")
    testImplementation("junit:junit:4.13.2")
}
