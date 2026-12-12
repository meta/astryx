// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPlatformInfo's work behind its native seam (the generated
// AstryxPlatformInfoModule interface), with no engine type: what this binary has (the iOS twin is
// ios/AstryxPlatformInfoService.mm). The tables below are kept equal to the specs' version histories and to the iOS
// copy by src/platformInfo/platformInfo.test.ts, which reads both files, and are read by
// scripts/generate-contracts.mjs. The launch time, install time and measures answer only the app's own runtime (its
// AstryxModuleHost). Nothing runs at creation.
package org.astryx.platform

import android.content.Context
import android.os.Debug
import android.os.Process
import android.os.SystemClock
import androidx.webkit.WebViewFeature
import java.io.File
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import org.astryx.platform.seam.AstryxPlatformInfoSeamConstants
import org.astryx.platform.seam.AstryxPlatformInfoSeamConstantsApp
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformCompatCheck
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformComponent
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformFeature
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformLaunch
import org.astryx.platform.seam.AstryxPlatformInfoSeamPlatformMeasureResult
import org.astryx.platform.seam.AstryxPlatformInfoSeamRequest
import org.astryx.platform.seam.AstryxPlatformInfoSeamResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxPlatformInfoModule as PlatformInfoSeam

/** AstryxPlatformInfo's work as its native seam: any engine calls it with typed values. */
internal class AstryxPlatformInfoWork(private val host: AstryxModuleHost) : PlatformInfoSeam {
  private val context: Context
    get() = host.context

  override fun constants(): AstryxPlatformInfoSeamConstants {
    val startedAt = processStartedAtMs()
    return AstryxPlatformInfoSeamConstants(
        version = MODULE_VERSION.toDouble(),
        app = appInfo(),
        capabilities = AstryxCapabilityRegistrations.NAMES.joinToString(","),
        components = componentList().map { (name, revision) -> AstryxPlatformInfoSeamPlatformComponent(name = name, revision = revision.toDouble()) },
        launch = if (host.isApp && startedAt > 0) AstryxPlatformInfoSeamPlatformLaunch(processStartedAt = startedAt, isPrewarmed = false) else null,
        contractFeatures = contractFeatureList(),
    )
  }

  /** Version 5: the process's memory now, `Debug.MemoryInfo.getTotalPss()` in bytes, read off the module thread (the app runtime only). */
  override fun getMemory(request: AstryxPlatformInfoSeamRequest, promise: AstryxSeamPromise<AstryxPlatformInfoSeamPlatformMeasureResult>) {
    if (!host.isApp) return promise.resolve(notAllowed(MEASURE_PSS))
    MEASURES.execute {
      val kilobytes = runCatching { Debug.MemoryInfo().also { Debug.getMemoryInfo(it) }.totalPss.toLong() }.getOrDefault(-1L)
      promise.resolve(measure(if (kilobytes > 0) kilobytes * 1024.0 else -1.0, MEASURE_PSS))
    }
  }

  /** Version 5: the installed app's size, the base and split APKs' lengths in bytes, read off the module thread (the app runtime only). */
  override fun getBundleSize(request: AstryxPlatformInfoSeamRequest, promise: AstryxSeamPromise<AstryxPlatformInfoSeamPlatformMeasureResult>) {
    if (!host.isApp) return promise.resolve(notAllowed(MEASURE_APK))
    val info = context.applicationInfo
    MEASURES.execute { promise.resolve(measure(apkBytes(info.sourceDir, info.splitSourceDirs), MEASURE_APK)) }
  }

  override fun getInfo(request: AstryxPlatformInfoSeamRequest, promise: AstryxSeamPromise<AstryxPlatformInfoSeamResult>) {
    promise.resolve(
        AstryxPlatformInfoSeamResult(
            status = "ok",
            platform = "android",
            namespaceField = host.namespace,
            components = componentList().map { (name, revision) -> AstryxPlatformInfoSeamPlatformComponent(name = name, revision = revision.toDouble()) },
            features = FEATURES.map { (name, supported, note) -> AstryxPlatformInfoSeamPlatformFeature(name = name, isSupported = supported, note = note) },
            compat = compat().map { (name, ok, note) -> AstryxPlatformInfoSeamPlatformCompatCheck(name = name, isOk = ok, note = note) },
            reason = "",
            message = "",
        ))
  }

  /** Each native component's revision: core's table and what the capabilities registered, by name. */
  private fun contractFeatureList(): List<String> = (CONTRACT_FEATURES + AstryxPlatformRegistry.contractFeatures()).distinct().sorted()

  private fun componentList(): List<Pair<String, Int>> = (COMPONENT_REVISIONS + AstryxPlatformRegistry.componentRevisions().toList()).sortedBy { it.first }

  /**
   * The host app's versionName, versionCode (as a string), package name and (version 4) install time: `PackageInfo.lastUpdateTime`
   * — when this binary was installed or updated (`adb install -r` included; equal to firstInstallTime on a fresh install), not
   * the first install, which would survive updates — as ISO 8601 (UTC); '' when the package cannot be read, and '' for a Preview
   * project's runtime (the host's install time is meaningless to a project and a needless fingerprint).
   */
  private fun appInfo(): AstryxPlatformInfoSeamConstantsApp {
    val info = runCatching { context.packageManager.getPackageInfo(context.packageName, 0) }.getOrNull()
    @Suppress("DEPRECATION")
    val build = info?.let { if (android.os.Build.VERSION.SDK_INT >= 28) it.longVersionCode.toString() else it.versionCode.toString() } ?: ""
    val installedAt = if (host.isApp) info?.lastUpdateTime?.takeIf { it > 0 }?.let { installedAtIso(it) } ?: "" else ""
    return AstryxPlatformInfoSeamConstantsApp(version = info?.versionName ?: "", build = build, identifier = context.packageName, installedAt = installedAt)
  }

  /** The private touchpoints the package leans on, checked in this binary (H11's self-check): the engine's first, then the web view's. */
  private fun compat(): List<Triple<String, Boolean, String>> =
      host.compatChecks +
          listOf(
              Triple("webViewMultiProfile", runCatching { WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE) }.getOrDefault(false), "AndroidX WebKit profiles: a project's own cookies and storage, ephemeral web views"),
              Triple("webViewDocumentStartScript", runCatching { WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT) && WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) }.getOrDefault(false), "the web view's channel and hardening at document start"),
          )

  internal companion object {
    const val MODULE_VERSION = 1
    internal const val MEASURE_PSS = "total-pss"
    internal const val MEASURE_APK = "apk-files"

    /** One background thread for the version-5 measures: a PSS read walks the process's mappings (tens of milliseconds). */
    private val MEASURES: ExecutorService by lazy { Executors.newSingleThreadExecutor { runnable -> Thread(runnable, "AstryxPlatformInfo-measure").apply { isDaemon = true } } }

    /**
     * When this process started, epoch milliseconds: `Process.getStartElapsedRealtime()` (API 24) placed on the wall clock
     * (`currentTimeMillis` less the time elapsed since); 0 when it cannot be read.
     */
    internal fun processStartedAtMs(
        now: Long = System.currentTimeMillis(),
        elapsed: Long = SystemClock.elapsedRealtime(),
        startElapsed: Long = runCatching { Process.getStartElapsedRealtime() }.getOrDefault(-1L),
    ): Double = if (startElapsed <= 0 || startElapsed > elapsed) 0.0 else (now - (elapsed - startElapsed)).toDouble()

    /** The base APK and every split APK's length in bytes (no cap); -1 when the base cannot be read. */
    internal fun apkBytes(base: String?, splits: Array<String>?): Double {
      val baseFile = base?.let { File(it) } ?: return -1.0
      if (!baseFile.isFile) return -1.0
      return (listOf(baseFile) + (splits ?: emptyArray()).map { File(it) }.filter { it.isFile }).sumOf { it.length() }.toDouble()
    }

    private fun measure(bytes: Double, measure: String) =
        AstryxPlatformInfoSeamPlatformMeasureResult(
            status = if (bytes >= 0) "ok" else "error",
            bytes = if (bytes >= 0) bytes else 0.0,
            measure = measure,
            reason = if (bytes >= 0) "" else "unavailable",
            message = if (bytes >= 0) "" else "The system did not answer",
        )

    private fun notAllowed(measure: String) =
        AstryxPlatformInfoSeamPlatformMeasureResult(
            status = "error",
            bytes = 0.0,
            measure = measure,
            reason = "not-allowed",
            message = "The app's process is not a Preview project's to measure",
        )

    /** Epoch milliseconds as ISO 8601 in UTC (`2026-11-11T22:14:00Z`), the shape JavaScript's `Date.parse` reads everywhere (minSdk 24: no java.time). */
    internal fun installedAtIso(epochMillis: Long): String =
        java.text.SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", java.util.Locale.US)
            .apply { timeZone = java.util.TimeZone.getTimeZone("UTC") }
            .format(java.util.Date(epochMillis))

    // BEGIN COMPONENT REVISIONS
    // Core's own components registered on Android (a view manager each; the iOS-only views are absent: `components` is
    // the revision probe, so a name here means "registered in this binary"); each capability registers its own
    // (AstryxPlatformRegistry COMPONENT_REVISION). Read by the served-components test beside the registry's.
    internal val COMPONENT_REVISIONS: List<Pair<String, Int>> =
        listOf(
            "AstryxDragItem" to 1, "AstryxDropZone" to 1, "AstryxGestureOwnerView" to 1, "AstryxGlassView" to 1, "AstryxIconView" to 1, "AstryxImageView" to 1,
            "AstryxKeyboardDock" to 1,
            "AstryxSafeAreaProvider" to 1, "AstryxSafeAreaView" to 1, "AstryxSelectableText" to 1, "AstryxTouchShieldView" to 1, "AstryxVectorView" to 1,
            "AstryxWindowStatusBar" to 1,
        )
    // END COMPONENT REVISIONS

    // BEGIN CONTRACT FEATURES
    // Core's named contract features (platform/contracts/features.json); each capability registers its own
    // (AstryxPlatformRegistry CONTRACT_FEATURE).
    internal val CONTRACT_FEATURES: List<String> =
        listOf("AstryxAppearance.launch-link", "AstryxAppearance.persist-false", "AstryxAppearance.run-override", "AstryxFilePicker.media-details", "AstryxImageView.hash-placeholder", "AstryxNativeTextField.search-field", "AstryxPermissions.microphone")
    // END CONTRACT FEATURES

    // BEGIN FEATURES
    private val FEATURES: List<Triple<String, Boolean, String>> =
        listOf(
            Triple("authSession.prefersEphemeral", false, "not guaranteed: Chrome's Auth Tab (132+) honours it (a Preview project's default); the Custom Tab fallback shares the browser's cookies"),
            Triple("authSession.safariView", false, "a Custom Tab (or Chrome's Auth Tab) either way"),
            Triple("authSession.followUp", true, "a declared follow-up rides the sign-in's consent (one sheet; bound to its destination, 20 s, single-use; no placeholder between the two tabs)"),
            Triple("secureStorage.requireUserPresence", false, "not built yet (an auth-bound Keystore key with BiometricPrompt): unsupported-option"),
            Triple("files.shareCompletion", false, "shared means the share sheet opened; Android does not report completion"),
            Triple("media.autoPictureInPicture", false, "startsPictureInPictureAutomatically is ignored: auto-enter belongs to the app's own activity, which the platform does not own; startPictureInPicture() opens the window"),
            Triple("media.stopPictureInPicture", false, "the system ends picture-in-picture; the app cannot"),
            Triple("presentationHost.nativeSheet", false, "the library draws its sheet"),
            Triple("symbols.systemSymbols", false, "the library draws the theme's icon masks"),
            Triple("material.systemMaterial", false, "the library draws a translucent token fill"),
            Triple("datePicker.dialogModule", true, "Material date, range and time picker dialogs"),
            Triple("webView.ephemeralStore", true, "a throwaway WebKit profile Chromium writes to app storage while the view lives, deleted after"),
            Triple("dailyMetrics.systemReport", false, "Android delivers no on-device daily metrics (Android vitals live in the Play Console): AstryxDailyMetrics.latest() answers reason os"),
            Triple("systemMenu.preview", false, "no system menu view on Android: the library draws its menus"),
        )
    // END FEATURES
  }
}
