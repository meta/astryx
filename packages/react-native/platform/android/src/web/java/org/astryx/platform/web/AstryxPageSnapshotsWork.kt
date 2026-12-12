// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPageSnapshots' work behind its native seam (the generated
// AstryxPageSnapshotsModule interface), with no engine type: a picture of an HTML document, drawn by an offscreen
// WebView in a throwaway profile with the network refused, written as a PNG to the runtime's AstryxFiles cache and
// committed only if that cache was not cleared since the capture was asked. One capture at a time for the process; only
// the app's own runtime (its AstryxModuleHost) may take one. The rules, the queue and the job are here too. The engine
// calls `invalidate` when its runtime goes away (its snapshots are cancelled).
package org.astryx.platform.web

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.View
import android.webkit.ClientCertRequest
import android.webkit.HttpAuthHandler
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.io.File
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxPageSnapshotsModule as PageSnapshotsSeam
import org.astryx.platform.seam.AstryxPageSnapshotsSeamConstants
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCancelRequest
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCancelResult
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCaptureRequest
import org.astryx.platform.seam.AstryxPageSnapshotsSeamPageSnapshotCaptureResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.AstryxFilesGeneration
import org.astryx.platform.storage.StorageSpace

private const val TAG = "AstryxPageSnapshots"

/** The pure rules (JVM: AstryxPageSnapshotRulesTest; the iOS twins are the C functions of AstryxPageSnapshots.h). */
internal object AstryxPageSnapshotRules {
  /** The page's host: under the reserved `.invalid` TLD, distinct from every `*.astryx-bundle.invalid` bundle host. */
  const val HOST = "snapshot.astryx.invalid"
  const val PAGE_URL = "https://snapshot.astryx.invalid/"
  /** The response header on every answer of the interceptor. */
  const val CONTENT_SECURITY_POLICY = "sandbox; default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
  const val NAME_PREFIX = "page-snapshot-"
  /** What a `<link` start tag becomes in the served document: an unknown element, no rel. */
  const val INERT_LINK_TAG = "<x-astryx-inert-link"

  /** A start tag named `link` in any ASCII case, as the HTML tokenizer reads one (tab, LF, FF, CR, space, `/` or `>` after it). */
  private val LINK_START_TAG = Regex("<[lL][iI][nN][kK](?=[\\t\\n\\u000C\\r />])")

  /**
   * The document as it is served: every `<link` start tag renamed to an unknown element, so no resource hint
   * (preconnect, dns-prefetch, prefetch, preload, prerender) or stylesheet link acts — a preconnect opens a socket
   * without a request, which neither `shouldInterceptRequest` nor `blockNetworkLoads` sees (measured: one empty TCP
   * connection on API 36, WebView 133). Everything else is unchanged.
   */
  fun inertDocument(html: String): String = LINK_START_TAG.replace(html, INERT_LINK_TAG)

  /** What the interceptor answers a request. */
  enum class Verdict {
    /** The page, once: the main frame's GET of the page URL. */
    PAGE,
    /** Everything else: an empty 403 (never null, never the network). */
    REFUSE,
  }

  fun verdict(url: String?, method: String?, isMainFrame: Boolean, alreadyServed: Boolean): Verdict =
      if (!alreadyServed && isMainFrame && url == PAGE_URL && (method ?: "GET").equals("GET", ignoreCase = true)) Verdict.PAGE else Verdict.REFUSE

  /** The headers of every answer (the page adds its type). */
  fun headers(): Map<String, String> = mapOf("Content-Security-Policy" to CONTENT_SECURITY_POLICY, "X-Content-Type-Options" to "nosniff", "Cache-Control" to "no-store", "X-DNS-Prefetch-Control" to "off")

  /** Only the job's first navigation runs, the main frame to the page URL; every later one is cancelled. */
  fun allowsNavigation(isFirstNavigation: Boolean, isMainFrame: Boolean, url: String?): Boolean = isFirstNavigation && isMainFrame && url == PAGE_URL

  /** The settings a snapshot view must read back: scripts, Safe Browsing, file/content access, DOM storage and windows off; network loads blocked. */
  val REQUIRED_SETTINGS: Map<String, Boolean> =
      mapOf("javaScript" to false, "blockNetworkLoads" to true, "safeBrowsing" to false, "fileAccess" to false, "contentAccess" to false, "domStorage" to false, "multipleWindows" to false)

  /** Whether every required setting reads back as required (a missing one does not hold). */
  fun settingsHold(read: Map<String, Boolean>): Boolean = REQUIRED_SETTINGS.all { (key, value) -> read[key] == value }

  /** `#rrggbb` as an opaque ARGB colour, or null. */
  fun parseColour(hex: String?): Int? {
    if (hex == null || hex.length != 7 || hex[0] != '#' || !hex.substring(1).all { it in '0'..'9' || it in 'a'..'f' || it in 'A'..'F' }) return null
    return (0xff shl 24) or hex.substring(1).toInt(16)
  }

  /** The picture's pixel size: the layout size × `density`, or scaled so its longest side is `maxPixels`; each side rounded, at least 1. */
  fun pixelSize(width: Double, height: Double, density: Double, maxPixels: Double): Pair<Int, Int> {
    val factor = if (maxPixels > 0) maxPixels / max(width, height) else density
    return Pair(max(1.0, (width * factor).roundToInt().toDouble()).toInt(), max(1.0, (height * factor).roundToInt().toDouble()).toInt())
  }

  /**
   * Null, or why a `width`×`height` ARGB_8888 bitmap cannot be made: its byte count must fit Android's 32-bit
   * `Bitmap.getByteCount()` (the platform's limit, named in the message).
   */
  fun sizeRefusal(width: Long, height: Long): String? =
      if (width * height * 4L <= Int.MAX_VALUE.toLong()) null
      else "The picture would be ${width}×$height pixels; an Android bitmap's byte count is a 32-bit int (Bitmap.getByteCount, at most ${Int.MAX_VALUE} bytes): pass maxPixels."

  /** Whether every pixel (ARGB) is `colour`, each channel within 2 (colour matching). */
  fun isBlank(pixels: IntArray, colour: Int): Boolean {
    val r = (colour shr 16) and 0xff
    val g = (colour shr 8) and 0xff
    val b = colour and 0xff
    for (pixel in pixels) {
      if (abs(((pixel shr 16) and 0xff) - r) > 2 || abs(((pixel shr 8) and 0xff) - g) > 2 || abs((pixel and 0xff) - b) > 2) return false
    }
    return true
  }

  /** `page-snapshot-<SHA-256 hex of the inputs>.png`, the same bytes as iOS hashes: the same inputs, the same name on both. */
  fun name(html: String, width: Double, height: Double, background: String, maxPixels: Double): String {
    val digest = MessageDigest.getInstance("SHA-256")
    val document = html.toByteArray(Charsets.UTF_8)
    digest.update("${document.size}\n".toByteArray(Charsets.UTF_8))
    digest.update(document)
    digest.update("\n${number(width)}\n${number(height)}\n${background.lowercase()}\n${number(maxPixels)}".toByteArray(Charsets.UTF_8))
    return NAME_PREFIX + digest.digest().joinToString("") { "%02x".format(it) } + ".png"
  }

  /**
   * A double as C's `%.17g` writes it (iOS's half of the name): 17 significant digits of the EXACT binary value (round
   * half to even), trailing zeros dropped; plain notation for exponents -5..16, else `d.ddde±XX`. (Java's own `%g` starts
   * from the shortest decimal and would write 0.1 where C writes 0.10000000000000001.)
   */
  internal fun number(value: Double): String {
    if (!value.isFinite()) return if (value.isNaN()) "nan" else if (value > 0) "inf" else "-inf"
    if (value == 0.0) return if (1.0 / value < 0) "-0" else "0"
    val rounded = java.math.BigDecimal(value).round(java.math.MathContext(17, java.math.RoundingMode.HALF_EVEN))
    val exponent = rounded.precision() - rounded.scale() - 1
    if (exponent < -4 || exponent >= 17) {
      val digits = rounded.unscaledValue().abs().toString().trimEnd('0').ifEmpty { "0" }
      val mantissa = if (digits.length > 1) digits[0] + "." + digits.substring(1) else digits
      val sign = if (rounded.signum() < 0) "-" else ""
      return sign + mantissa + "e" + (if (exponent < 0) "-" else "+") + abs(exponent).toString().padStart(2, '0')
    }
    return rounded.stripTrailingZeros().toPlainString()
  }
}

/** One FIFO queue of jobs, one running at a time (main thread; JVM-tested). */
internal class AstryxPageSnapshotQueue {
  private val ids = ArrayDeque<String>()
  private val starts = HashMap<String, () -> Unit>()
  var running: String? = null
    private set
  val waiting: Int
    get() = ids.size

  /** Adds a job; `start` runs when it reaches the front (at once when nothing runs). False: the id is already queued or running. */
  fun enqueue(requestId: String, start: () -> Unit): Boolean {
    if (requestId == running || starts.containsKey(requestId)) return false
    ids.addLast(requestId)
    starts[requestId] = start
    startNext()
    return true
  }

  /** A queued job leaves (its start never runs); a running one answers true too (the caller stops it); unknown: null. */
  fun cancel(requestId: String): Boolean? {
    if (requestId == running) return true
    if (starts.remove(requestId) == null) return null
    ids.remove(requestId)
    return false
  }

  /** The running job ended: the next starts. */
  fun finish(requestId: String) {
    if (requestId != running) return
    running = null
    startNext()
  }

  private fun startNext() {
    if (running != null || ids.isEmpty()) return
    val next = ids.removeFirst()
    val start = starts.remove(next) ?: return
    running = next
    start()
  }
}

/** One job (main thread). `completion` runs once with the module's result. */
@SuppressLint("SetJavaScriptEnabled", "ViewConstructor")
internal class AstryxPageSnapshotJob(
    private val context: Context,
    val requestId: String,
    private val namespace: String,
    private val html: String,
    private val width: Double,
    private val height: Double,
    private val timeoutMs: Double,
    private val background: String,
    private val maxPixels: Double,
    /** The namespace's AstryxFiles clear generation when the call arrived (a clear after it drops the picture). */
    private val generation: Long,
    private var completion: ((AstryxPageSnapshotsSeamPageSnapshotCaptureResult) -> Unit)?,
) {
  private val main = Handler(Looper.getMainLooper())
  private var view: WebView? = null
  private var profile: String? = null
  private var colour = Color.WHITE
  private var pixels = Pair(1, 1)
  private var layout = Pair(1, 1)
  private var navigated = false
  private var picturing = false
  private var drew = false
  private var done = false
  private val served = AtomicBoolean(false)

  fun start() {
    colour = AstryxPageSnapshotRules.parseColour(background) ?: return finish(failure("error", "invalid-option", "background is a #rrggbb colour"))
    if (!(width > 0 && height > 0 && width.isFinite() && height.isFinite() && timeoutMs > 0 && timeoutMs.isFinite() && maxPixels >= 0)) return finish(failure("error", "invalid-option", "width, height and timeoutMs are finite and above 0"))
    if (!AstryxPageSnapshotsWork.isSupported()) return finish(failure("error", "unavailable", "This device's WebView keeps no profile apart (MULTI_PROFILE) or cannot turn Safe Browsing off: no page snapshot"))
    val density = context.resources.displayMetrics.density.toDouble()
    pixels = AstryxPageSnapshotRules.pixelSize(width, height, density, maxPixels)
    layout = Pair(max(1, (width * density).roundToInt()), max(1, (height * density).roundToInt()))
    val refusal = AstryxPageSnapshotRules.sizeRefusal(pixels.first.toLong(), pixels.second.toLong()) ?: AstryxPageSnapshotRules.sizeRefusal(layout.first.toLong(), layout.second.toLong())
    if (refusal != null) return finish(failure("error", "invalid-option", refusal))
    // A clear since the call arrived (a sign-out while the job waited in the queue): nothing is drawn.
    if (AstryxFilesGeneration.current(namespace) != generation) return finish(failure("cancelled", "", "The cache was cleared before the picture was made"))
    val name = AstryxEphemeralProfiles.create(context) ?: return finish(failure("error", "unavailable", "The snapshot's own WebView profile could not be made"))
    profile = name
    val web =
        try {
          WebView(context).also { WebViewCompat.setProfile(it, name) }
        } catch (error: Exception) {
          Log.w(TAG, "page snapshot view: ${error.javaClass.simpleName}")
          return finish(failure("error", "unavailable", "No WebView here: ${error.javaClass.simpleName}"))
        }
    view = web
    if (!configure(web)) return finish(failure("error", "unavailable", "The snapshot view's settings could not be applied"))
    web.measure(View.MeasureSpec.makeMeasureSpec(layout.first, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(layout.second, View.MeasureSpec.EXACTLY))
    web.layout(0, 0, layout.first, layout.second)
    navigated = true
    web.loadUrl(AstryxPageSnapshotRules.PAGE_URL)
    main.postDelayed({ picture() }, timeoutMs.toLong())
  }

  /** The fixed settings (false when one cannot be applied: the job then loads nothing). */
  @Suppress("DEPRECATION") // databaseEnabled: off, as every other store
  private fun configure(web: WebView): Boolean =
      runCatching {
        web.settings.apply {
          javaScriptEnabled = false
          javaScriptCanOpenWindowsAutomatically = false
          setSupportMultipleWindows(false)
          blockNetworkLoads = true
          blockNetworkImage = true
          allowFileAccess = false
          allowContentAccess = false
          domStorageEnabled = false
          databaseEnabled = false
          cacheMode = WebSettings.LOAD_NO_CACHE
          mediaPlaybackRequiresUserGesture = true
          setGeolocationEnabled(false)
          offscreenPreRaster = true
          loadsImagesAutomatically = true
        }
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) WebSettingsCompat.setSafeBrowsingEnabled(web.settings, false)
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) web.settings.safeBrowsingEnabled = false
        else return false
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) WebSettingsCompat.setAlgorithmicDarkeningAllowed(web.settings, false)
        web.setBackgroundColor(colour)
        // A software layer: an unattached WebView draws its page through draw(Canvas) without the window's compositor.
        web.setLayerType(View.LAYER_TYPE_SOFTWARE, null)
        // Never interactive and never in an accessibility tree: no press, long press or haptics to offer.
        web.isClickable = false
        web.isLongClickable = false
        web.isFocusable = false
        web.isHapticFeedbackEnabled = false
        web.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        web.webViewClient = Client()
        web.webChromeClient = Chrome()
        settingsHold(web)
      }.onFailure { Log.w(TAG, "page snapshot settings: ${it.javaClass.simpleName}") }.getOrDefault(false)

  /**
   * The settings read back from the view (security condition: asserted, not assumed): any that did not take fails the
   * job closed (`unavailable`, nothing loads). Logged once per process with what was read, for the device proofs.
   */
  private fun settingsHold(web: WebView): Boolean {
    val settings = web.settings
    val safeBrowsing =
        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) WebSettingsCompat.getSafeBrowsingEnabled(settings)
        else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) settings.safeBrowsingEnabled
        else true
    val read =
        mapOf(
            "javaScript" to settings.javaScriptEnabled,
            "blockNetworkLoads" to settings.blockNetworkLoads,
            "safeBrowsing" to safeBrowsing,
            "fileAccess" to settings.allowFileAccess,
            "contentAccess" to settings.allowContentAccess,
            "domStorage" to settings.domStorageEnabled,
            "multipleWindows" to settings.supportMultipleWindows(),
        )
    val holds = AstryxPageSnapshotRules.settingsHold(read)
    if (!settingsLogged || !holds) {
      settingsLogged = true
      Log.i(TAG, "page snapshot settings ${if (holds) "verified" else "REFUSED"}: $read")
    }
    return holds
  }

  /** Takes the picture once: at the load's end or at the load window's. */
  fun picture() {
    val web = view ?: return
    if (done || picturing) return
    picturing = true
    main.postDelayed({ finish(failure("error", "timeout", "The picture did not come within the load window after the load")) }, timeoutMs.toLong())
    val draw = Runnable {
      if (done || drew) return@Runnable
      drew = true
      drawn(web)
    }
    // After the next frame of content is ready (VISUAL_STATE_CALLBACK) — or after a short wait, whichever comes first:
    // a view in no window may never commit a frame, so the callback alone could leave every job to its timeout.
    if (WebViewFeature.isFeatureSupported(WebViewFeature.VISUAL_STATE_CALLBACK)) WebViewCompat.postVisualStateCallback(web, 1L) { main.post(draw) }
    main.postDelayed(draw, VISUAL_STATE_WAIT_MS)
  }

  private fun drawn(web: WebView) {
    val bitmap: Bitmap
    val picture: Bitmap
    val blank: Boolean
    try {
      bitmap = Bitmap.createBitmap(layout.first, layout.second, Bitmap.Config.ARGB_8888)
      Canvas(bitmap).apply {
        drawColor(colour)
        web.draw(this)
      }
      picture = if (bitmap.width == pixels.first && bitmap.height == pixels.second) bitmap else Bitmap.createScaledBitmap(bitmap, pixels.first, pixels.second, true)
      val values = IntArray(picture.width * picture.height)
      picture.getPixels(values, 0, picture.width, 0, 0, picture.width, picture.height)
      blank = AstryxPageSnapshotRules.isBlank(values, colour)
    } catch (error: Throwable) {
      return finish(failure("error", "unavailable", "The picture's bitmap could not be made: ${error.javaClass.simpleName}"))
    }
    tearDown()
    val name = AstryxPageSnapshotRules.name(html, width, height, background, maxPixels)
    val directory = StorageSpace.filesCacheDir(context, namespace)
    val widthPx = picture.width
    val heightPx = picture.height
    files.execute {
      val temporary = runCatching { AstryxFilesGeneration.temporaryFile(directory, name) }.getOrNull()
      val written =
          temporary != null &&
              runCatching { FileOutputStream(temporary).use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) } }.getOrDefault(false)
      if (picture !== bitmap) bitmap.recycle()
      picture.recycle()
      main.post {
        // Cancelled meanwhile (cancel and this run on the main thread): the file never appears.
        if (done) {
          temporary?.delete()
          return@post
        }
        if (!written || temporary == null) {
          temporary?.delete()
          return@post finish(failure("error", "unavailable", "The picture could not be written to the cache"))
        }
        val destination = File(directory, name)
        if (!AstryxFilesGeneration.commitIf(namespace, generation, temporary, destination)) return@post finish(failure("cancelled", "", "The cache was cleared while the picture was made"))
        finish(
            AstryxPageSnapshotsSeamPageSnapshotCaptureResult(
                status = "ok",
                file = android.net.Uri.fromFile(destination).toString(),
                name = name,
                width = widthPx.toDouble(),
                height = heightPx.toDouble(),
                isBlank = blank,
                reason = "",
                message = "",
            ))
      }
    }
  }

  fun cancel() {
    finish(failure("cancelled", "", ""))
  }

  private fun finish(result: AstryxPageSnapshotsSeamPageSnapshotCaptureResult) {
    if (done) return
    done = true
    tearDown()
    if (result.status == "error") Log.i(TAG, "page snapshot: ${result.reason}")
    val callback = completion
    completion = null
    callback?.invoke(result)
  }

  private fun tearDown() {
    val web = view
    view = null
    val name = profile
    profile = null
    if (web != null) {
      runCatching { web.stopLoading() }
      if (name != null) AstryxEphemeralProfiles.scrub(web, name)
      runCatching { web.destroy() }
    }
    // The profile goes once its view is gone (WebView refuses while a view holds it; the start sweep takes a leftover).
    if (name != null) main.post { AstryxEphemeralProfiles.delete(name) }
  }

  private inner class Client : WebViewClient() {
    override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse {
      val url = request.url?.toString()
      val page = AstryxPageSnapshotRules.verdict(url, request.method, request.isForMainFrame, served.get()) == AstryxPageSnapshotRules.Verdict.PAGE && served.compareAndSet(false, true)
      val headers = AstryxPageSnapshotRules.headers()
      if (page) return WebResourceResponse("text/html", "utf-8", 200, "OK", headers, ByteArrayInputStream(AstryxPageSnapshotRules.inertDocument(html).toByteArray(Charsets.UTF_8)))
      return WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", headers + ("X-Astryx-Error" to "page-snapshot"), ByteArrayInputStream(ByteArray(0)))
    }

    /** Every navigation the page or a person starts is cancelled (the first load is ours, through loadUrl). */
    override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean = true

    override fun onPageFinished(view: WebView, url: String?) {
      if (url == AstryxPageSnapshotRules.PAGE_URL) picture()
    }

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
      if (request.isForMainFrame && request.url?.toString() == AstryxPageSnapshotRules.PAGE_URL) finish(failure("error", "unsupported-content", "The document did not load"))
    }

    override fun onReceivedHttpAuthRequest(view: WebView, handler: HttpAuthHandler, host: String?, realm: String?) {
      handler.cancel()
    }

    override fun onReceivedClientCertRequest(view: WebView, request: ClientCertRequest) {
      request.cancel()
    }

    @SuppressLint("WebViewClientOnReceivedSslError")
    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: android.net.http.SslError?) {
      handler.cancel()
    }

    override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
      finish(failure("error", "unsupported-content", "The render process ended while drawing the document"))
      return true
    }
  }

  private class Chrome : WebChromeClient() {
    override fun onCreateWindow(view: WebView?, isDialog: Boolean, isUserGesture: Boolean, resultMsg: android.os.Message?): Boolean = false

    override fun onPermissionRequest(request: PermissionRequest) {
      request.deny()
    }

    override fun onGeolocationPermissionsShowPrompt(origin: String?, callback: android.webkit.GeolocationPermissions.Callback?) {
      callback?.invoke(origin, false, false)
    }
  }

  companion object {
    /** The settings read-back is logged once per process (and on every refusal). */
    @Volatile private var settingsLogged = false
    /** How long the picture waits for the visual-state callback before drawing anyway (a software draw needs no frame). */
    private const val VISUAL_STATE_WAIT_MS = 300L
    private val files = Executors.newSingleThreadExecutor { runnable -> Thread(runnable, "AstryxPageSnapshots").apply { isDaemon = true } }

    fun failure(status: String, reason: String, message: String) =
        AstryxPageSnapshotsSeamPageSnapshotCaptureResult(status = status, file = "", name = "", width = 0.0, height = 0.0, isBlank = false, reason = reason, message = message)
  }
}

/** AstryxPageSnapshots' work as its native seam: any engine calls it with typed values, and reports its runtime's end. */
internal class AstryxPageSnapshotsWork(private val host: AstryxModuleHost) : PageSnapshotsSeam {
  private val main = Handler(Looper.getMainLooper())

  /** This work object's request ids, queued or running (main thread): an invalidated runtime's jobs are cancelled. */
  private val mine = HashSet<String>()

  private val context
    get() = host.context

  override fun constants(): AstryxPageSnapshotsSeamConstants = AstryxPageSnapshotsSeamConstants(version = MODULE_VERSION.toDouble(), isSupported = isSupported())

  override fun capture(request: AstryxPageSnapshotsSeamPageSnapshotCaptureRequest, promise: AstryxSeamPromise<AstryxPageSnapshotsSeamPageSnapshotCaptureResult>) {
    val namespace = host.namespace
    if (namespace != StorageSpace.APP) return promise.resolve(AstryxPageSnapshotJob.failure("error", "not-allowed", "Page snapshots are the app's own: a Preview project cannot take one"))
    val context = host.currentActivity ?: context.applicationContext
    // The clear generation is read on the storage thread, where AstryxFiles' clearCache bumps it: both calls arrive on the
    // native modules thread in JavaScript's order and queue there in that order, so it is exact both ways (a clear called
    // after this capture drops it; one called before never does). Cancel goes the same way, so it never overtakes.
    StorageSpace.execute {
      val generation = AstryxFilesGeneration.current(namespace)
      main.post { enqueue(context, request.requestId, namespace, request.html, request.width, request.height, request.timeoutMs, request.background, request.maxPixels, generation, promise) }
    }
  }

  override fun cancel(request: AstryxPageSnapshotsSeamPageSnapshotCancelRequest, promise: AstryxSeamPromise<AstryxPageSnapshotsSeamPageSnapshotCancelResult>) {
    val requestId = request.requestId
    // Through the storage thread as capture goes, so a cancel right after a capture finds its job.
    StorageSpace.execute { main.post { cancelOnMain(requestId, promise) } }
  }

  private fun enqueue(context: android.content.Context, requestId: String, namespace: String, html: String, width: Double, height: Double, timeoutMs: Double, background: String, maxPixels: Double, generation: Long, promise: AstryxSeamPromise<AstryxPageSnapshotsSeamPageSnapshotCaptureResult>) {
    if (requestId.isEmpty() || jobs.containsKey(requestId)) return promise.resolve(AstryxPageSnapshotJob.failure("error", "invalid-option", "requestId is empty or already in use"))
    val job =
        AstryxPageSnapshotJob(context, requestId, namespace, html, width, height, timeoutMs, background, maxPixels, generation) { result ->
          jobs.remove(requestId)
          mine.remove(requestId)
          queue.finish(requestId)
          promise.resolve(result)
        }
    jobs[requestId] = job
    mine.add(requestId)
    if (!queue.enqueue(requestId) { job.start() }) {
      jobs.remove(requestId)
      mine.remove(requestId)
      promise.resolve(AstryxPageSnapshotJob.failure("error", "invalid-option", "requestId is already queued"))
    }
  }

  private fun cancelOnMain(requestId: String, promise: AstryxSeamPromise<AstryxPageSnapshotsSeamPageSnapshotCancelResult>) {
    val job = jobs[requestId]
    if (job == null || requestId !in mine || queue.cancel(requestId) == null) {
      return promise.resolve(AstryxPageSnapshotsSeamPageSnapshotCancelResult(status = "error", reason = "no-request", message = "No queued or running snapshot has that id"))
    }
    // A queued job left the queue; a running one stops. Either resolves `cancelled` (its completion frees the queue).
    job.cancel()
    promise.resolve(AstryxPageSnapshotsSeamPageSnapshotCancelResult(status = "ok", reason = "", message = ""))
  }

  /** The runtime went away: its queued and running snapshots are cancelled. */
  fun invalidate() {
    val ids = mine.toList()
    main.post {
      for (requestId in ids) {
        queue.cancel(requestId)
        jobs[requestId]?.cancel()
      }
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1
    /** The process's one queue and its jobs by request id (main thread; H1). */
    private val queue = AstryxPageSnapshotQueue()
    private val jobs = HashMap<String, AstryxPageSnapshotJob>()

    /** MULTI_PROFILE (the throwaway profile) and a way to turn Safe Browsing off for the view; no fallback. */
    fun isSupported(): Boolean =
        runCatching {
          WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE) &&
              (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE) || Build.VERSION.SDK_INT >= Build.VERSION_CODES.O)
        }.getOrDefault(false)
  }
}
