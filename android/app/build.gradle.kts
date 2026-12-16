plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "it.chainintegrate.account"
    compileSdk = 35
    defaultConfig {
        applicationId = "it.chainintegrate.account"
        // Android 11: the Keystore key unlocked by fingerprint, face or the phone's PIN (README.md, "The phone's key").
        minSdk = 30
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        // The only service the app talks to (NativeBridge: requests anywhere else are refused).
        buildConfigField("String", "SERVICE", "\"https://account.chainintegrate.it\"")
    }
    buildFeatures { buildConfig = true }
    buildTypes {
        release {
            isMinifyEnabled = false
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
    // The QR scanner, without Google Play services (the app is installed from ChainIntegrate's site).
    implementation("com.journeyapps:zxing-android-embedded:4.3.0")
}
