// ChainIntegrate Account for Android (README.md). Built by GitHub Actions (.github/workflows/android.yml) with
// Gradle 8.11.1, no wrapper committed.
pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "chainintegrate-account"
include(":app")
