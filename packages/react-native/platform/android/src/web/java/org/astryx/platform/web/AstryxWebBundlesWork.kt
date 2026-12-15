// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebBundles' work behind its native seam (the generated AstryxWebBundlesModule
// interface), with no engine type: the app runtime's bundled folders served on their own origin, and the byte route (a
// page's `/_app/…` request goes to the runtime as `onRequest`, through the engine's event sink, and the runtime answers
// with `respond` / `write` / `end`). Only the app's own runtime (its AstryxModuleHost) registers folders. The rules,
// the registry and the router's process-wide pieces are here too. The engine calls `invalidate` when its runtime goes
// away.
package org.astryx.platform.web

import android.util.Log
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxWebBundlesModule as WebBundlesSeam
import org.astryx.platform.seam.AstryxWebBundlesModuleEvents
import org.astryx.platform.seam.AstryxWebBundlesSeamConstants
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleNameRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRegisterRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRegisterResult
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRequestIdRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleRespondRequest
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleResult
import org.astryx.platform.seam.AstryxWebBundlesSeamWebBundleWriteRequest
import org.astryx.platform.storage.StorageSpace

internal data class WebBundleRecord(val namespace: String, val name: String, val resource: String)

internal object AstryxWebBundleRules {
  /** The public scheme (what events report and iOS serves). */
  const val SCHEME = "astryx-bundle"
  /** The Android origin's host suffix: `.invalid` never resolves. */
  const val HOST_SUFFIX = ".astryx-bundle.invalid"
  const val APP_ROUTE_PREFIX = "/_app/"

  /** The path the app's `onRequest` receives for a checked app-route path: the part under `/_app`, keeping its leading slash (`/_app/data` → `/data`; iOS's `appPath`). */
  fun appRoutePath(checkedPath: String): String = checkedPath.substring(APP_ROUTE_PREFIX.length - 1)
  const val ERROR_HEADER = "X-Astryx-Error"

  /** A bundle name: a DNS label — 1–63 of `a-z0-9`, hyphens inside only. */
  fun isName(name: String?): Boolean {
    if (name.isNullOrEmpty() || name.length > 63) return false
    return name.withIndex().all { (i, c) -> c in 'a'..'z' || c in '0'..'9' || (c == '-' && i > 0 && i + 1 < name.length) }
  }

  /** The host of `name`'s Android origin. */
  fun host(name: String): String = name + HOST_SUFFIX

  /** The bundle name an https host names, or null (not a bundle host, or not a name). */
  fun nameForHost(host: String?): String? {
    val lower = host?.lowercase() ?: return null
    if (!lower.endsWith(HOST_SUFFIX)) return null
    val name = lower.removeSuffix(HOST_SUFFIX)
    return if (isName(name)) name else null
  }

  /** The page URL a view loads for `name` and `bundlePath` (default `/index.html`; the path as given, query included). */
  fun pageUrl(name: String, bundlePath: String?): String = "https://${host(name)}${bundlePath?.takeIf { it.startsWith("/") } ?: "/index.html"}"

  /** The URL a view's events report: the view's own origin in its iOS shape (`astryx-bundle://<name>/…`); any other URL as is. */
  fun eventUrl(url: String?, name: String): String {
    val text = url ?: return ""
    val prefix = "https://${host(name)}"
    if (!text.lowercase().startsWith(prefix)) return text
    val rest = text.substring(prefix.length)
    return "$SCHEME://$name${if (rest.isEmpty()) "/" else rest}"
  }

  private val CONTROL = Regex("[\\p{Cc}\\p{Cf}]")

  /** Whether a decoded path segment may be served: not empty, not `.`/`..`, no leading dot, no backslash, no control character. */
  fun segmentAllowed(segment: String): Boolean =
      segment.isNotEmpty() && segment != "." && segment != ".." && !segment.startsWith(".") && !segment.contains('\\') && !CONTROL.containsMatchIn(segment)

  /**
   * The checked file path for a request's percent-encoded path (`Uri.encodedPath`), or null when refused: decoded as a
   * whole (so `%2F` is a separator and `%2e%2e` is `..`), then checked segment by segment; `/`, empty and a trailing
   * slash mean that folder's `index.html` — under the byte route a trailing slash stays (the app sees the path as asked).
   */
  fun checkedPath(encodedPath: String?): String? {
    if (encodedPath.isNullOrEmpty() || encodedPath == "/") return "/index.html"
    val decoded = runCatching { java.net.URLDecoder.decode(encodedPath.replace("+", "%2B"), "UTF-8") }.getOrNull() ?: return null
    if (!decoded.startsWith("/")) return null
    val parts = decoded.substring(1).split("/")
    val appRoute = parts.size > 1 && parts[0] == "_app"
    val segments = ArrayList<String>(parts.size)
    for ((i, segment) in parts.withIndex()) {
      if (segment.isEmpty() && i + 1 == parts.size) {
        segments.add(if (appRoute) "" else "index.html")
        break
      }
      if (!segmentAllowed(segment)) return null
      segments.add(segment)
    }
    return "/" + segments.joinToString("/")
  }

  fun isAppRoute(checkedPath: String): Boolean = checkedPath.startsWith(APP_ROUTE_PREFIX)

  /** The closed media-type table: what a bundled web app ships (documents, scripts, styles, data, wasm, fonts, images, media, text). */
  private val MIME =
      mapOf(
          "html" to "text/html",
          "htm" to "text/html",
          "js" to "text/javascript",
          "mjs" to "text/javascript",
          "css" to "text/css",
          "json" to "application/json",
          "map" to "application/json",
          "wasm" to "application/wasm",
          "svg" to "image/svg+xml",
          "png" to "image/png",
          "jpg" to "image/jpeg",
          "jpeg" to "image/jpeg",
          "gif" to "image/gif",
          "webp" to "image/webp",
          "avif" to "image/avif",
          "ico" to "image/x-icon",
          "woff" to "font/woff",
          "woff2" to "font/woff2",
          "ttf" to "font/ttf",
          "otf" to "font/otf",
          "txt" to "text/plain",
          "md" to "text/markdown",
          "xml" to "application/xml",
          "webmanifest" to "application/manifest+json",
          "mp4" to "video/mp4",
          "m4v" to "video/mp4",
          "webm" to "video/webm",
          "mp3" to "audio/mpeg",
          "m4a" to "audio/mp4",
          "ogg" to "audio/ogg",
          "wav" to "audio/wav",
          "pdf" to "application/pdf",
          "csv" to "text/csv",
      )

  /** Text types carry `charset=utf-8` (WebResourceResponse's encoding). */
  private val TEXT = setOf("text/html", "text/javascript", "text/css", "application/json", "text/plain", "text/markdown", "application/xml", "text/csv")

  /** The media type of `path`'s extension, or null for an unknown one (404, never sniffed). */
  fun mimeType(path: String): String? {
    val name = path.substringAfterLast('/')
    val dot = name.lastIndexOf('.')
    if (dot < 0 || dot + 1 >= name.length) return null
    return MIME[name.substring(dot + 1).lowercase()]
  }

  fun isText(mimeType: String): Boolean = mimeType in TEXT

  /** One `Range: bytes=…` header read against a body of `total` bytes. */
  data class Range(val present: Boolean, val valid: Boolean, val satisfiable: Boolean, val start: Long, val end: Long)

  fun parseRange(header: String?, total: Long): Range {
    val none = Range(present = false, valid = false, satisfiable = false, start = 0, end = 0)
    if (header == null) return none
    val absent = none.copy(present = true)
    val trimmed = header.replace(" ", "")
    if (!trimmed.lowercase().startsWith("bytes=")) return absent
    val spec = trimmed.substring(6)
    if (spec.contains(',')) return absent // several ranges: the whole body
    val dash = spec.indexOf('-')
    if (dash < 0) return absent
    val first = spec.substring(0, dash)
    val last = spec.substring(dash + 1)
    fun unsigned(text: String): Long? = if (text.isEmpty() || text.length > 18 || !text.all { it in '0'..'9' }) null else text.toLong()
    if (first.isEmpty()) {
      val suffix = unsigned(last) ?: return absent
      if (suffix == 0L) return absent
      if (total == 0L) return Range(present = true, valid = true, satisfiable = false, start = 0, end = 0)
      return Range(present = true, valid = true, satisfiable = true, start = if (suffix >= total) 0 else total - suffix, end = total - 1)
    }
    val start = unsigned(first) ?: return absent
    val end: Long
    if (last.isEmpty()) {
      end = if (total == 0L) 0 else total - 1
    } else {
      end = unsigned(last) ?: return absent
      if (end < start) return absent
    }
    if (total == 0L || start >= total) return Range(present = true, valid = true, satisfiable = false, start = 0, end = 0)
    return Range(present = true, valid = true, satisfiable = true, start = start, end = minOf(end, total - 1))
  }

  /**
   * The Content Security Policy EVERY served answer carries (a response header; iOS's directives): everything the page
   * loads, connects to or frames stays on its own origin or in-page; no directive names http, https or ws, so the
   * network stays closed whatever the page says — in `about:blank`/`srcdoc`/`blob:` children and blob workers too,
   * which inherit it (the WebSocket paths interception never sees, the step C reviews' condition). On every answer,
   * not only HTML: an SVG or XML document can run script and, loaded top-level or framed, inherits nothing (the step A
   * security review); harmless on scripts, images and fonts. `form-action`/`base-uri`/`object-src` (the step A reviews):
   * no form posts or base retargeting off the origin, no plugins — defence in depth under the navigation guard.
   */
  const val CONTENT_SECURITY_POLICY =
      "default-src 'self' blob: data: 'unsafe-inline' 'unsafe-eval'; connect-src 'self' blob: data:; frame-src 'self' blob: data: about:; worker-src 'self' blob:; form-action 'self'; base-uri 'self'; object-src 'none'"

  /** A `resource` (an assets folder name, slashes allowed): no leading slash, every segment allowed. */
  fun resourceAllowed(resource: String?): Boolean = !resource.isNullOrEmpty() && !resource.startsWith("/") && resource.split("/").all(::segmentAllowed)
}

/** The registered bundles, per runtime namespace (main thread or the module's thread; synchronized). */
internal object AstryxWebBundleRegistry {
  private val bundles = HashMap<String, HashMap<String, WebBundleRecord>>()

  /** Records `record`; true when a bundle of that name was registered by the namespace before (replaced for views mounted from now on). */
  fun register(record: WebBundleRecord): Boolean = synchronized(bundles) { bundles.getOrPut(record.namespace) { HashMap() }.put(record.name, record) != null }

  fun remove(namespace: String, name: String): Boolean = synchronized(bundles) { bundles[namespace]?.remove(name) != null }

  fun lookup(namespace: String, name: String): WebBundleRecord? = synchronized(bundles) { bundles[namespace]?.get(name) }

  /** A cleared namespace (preview/AstryxProjectData) forgets its bundles. */
  fun clear(namespace: String) {
    synchronized(bundles) { bundles.remove(namespace) }
  }
}

/** AstryxWebBundles' work as its native seam: any engine calls it with typed values and takes `onRequest` through `eventSink`. */
internal class AstryxWebBundlesWork(private val host: AstryxModuleHost) : WebBundlesSeam {
  private val context
    get() = host.context

  /** Where `onRequest` goes: the engine sets it before the first `register`. */
  override var eventSink: AstryxWebBundlesModuleEvents? = null

  override fun constants(): AstryxWebBundlesSeamConstants = AstryxWebBundlesSeamConstants(version = MODULE_VERSION.toDouble())

  override fun register(request: AstryxWebBundlesSeamWebBundleRegisterRequest, promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleRegisterResult>) {
    val namespace = host.namespace
    val name = request.name
    val resource = request.resource
    val origin = "${AstryxWebBundleRules.SCHEME}://$name"
    fun fail(reason: String, message: String) = promise.resolve(AstryxWebBundlesSeamWebBundleRegisterResult("error", origin, false, reason, message))
    if (!AstryxWebBundleRules.isName(name)) return fail("invalid-config", "A bundle name is a DNS label (a-z, 0-9, hyphens inside), at most 63 characters.")
    // Only the app's own runtime serves folders of the host app's assets (a Preview project would read the host's own
    // files into its page); a project may get a cache-folder kind later.
    if (namespace != StorageSpace.APP) return fail("invalid-config", "Only the app's runtime registers bundled folders.")
    if (!AstryxWebBundleRules.resourceAllowed(resource)) return fail("invalid-config", "resource names an assets folder: a relative path with no empty, '.', '..' or hidden segment.")
    val assets = context.assets
    val listed = runCatching { assets.list(resource) }.getOrNull()
    if (listed == null || listed.isEmpty()) return fail("not-found", "No such folder in the app's assets (the shell generator places astryx.shell.resources under assets/<name>/).")
    AstryxWebBundleRouter.attach(context)
    recordEmitter()
    val replaced = AstryxWebBundleRegistry.register(WebBundleRecord(namespace, name, resource))
    promise.resolve(AstryxWebBundlesSeamWebBundleRegisterResult("ok", origin, replaced, "", ""))
  }

  override fun remove(request: AstryxWebBundlesSeamWebBundleNameRequest, promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleResult>) {
    val namespace = host.namespace
    val name = request.name
    if (!AstryxWebBundleRules.isName(name)) return promise.resolve(AstryxWebBundlesSeamWebBundleResult("error", "invalid-config", "A bundle name is a DNS label."))
    AstryxWebBundleRegistry.remove(namespace, name)
    promise.resolve(AstryxWebBundlesSeamWebBundleResult("ok", "", ""))
  }

  // The byte route (AstryxWebBundleRequests): the app's answers to its runtime's open requests.
  override fun respond(request: AstryxWebBundlesSeamWebBundleRespondRequest, promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleResult>) {
    val namespace = host.namespace
    val start = request.contentRangeStart
    val end = request.contentRangeEnd
    val total = request.contentRangeTotal
    val given = listOf(start, end, total).count { it != null }
    if (given != 0 && given != 3) return promise.resolve(AstryxWebBundlesSeamWebBundleResult("error", "invalid-config", "contentRange needs start, end and total."))
    val verdict =
        AstryxWebBundleRouter.requests.respond(
            namespace = namespace,
            requestId = request.requestId,
            contentType = request.contentType,
            status = request.status?.toInt(),
            text = request.text,
            base64 = request.base64,
            file = request.file,
            isStream = request.isStream == true,
            contentRange = if (given == 3) Triple(start!!, end!!, total!!) else null,
            errorCode = request.errorCode,
        )
    settle(promise, verdict)
  }

  override fun write(request: AstryxWebBundlesSeamWebBundleWriteRequest, promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleResult>): Unit =
      settle(promise, AstryxWebBundleRouter.requests.write(host.namespace, request.requestId, request.base64))

  override fun end(request: AstryxWebBundlesSeamWebBundleRequestIdRequest, promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleResult>): Unit =
      settle(promise, AstryxWebBundleRouter.requests.end(host.namespace, request.requestId))

  private fun settle(promise: AstryxSeamPromise<AstryxWebBundlesSeamWebBundleResult>, verdict: Triple<String, String, String>) =
      promise.resolve(AstryxWebBundlesSeamWebBundleResult(verdict.first, verdict.second, verdict.third))

  /** This work object is the one of its runtime that `onRequest` events for that runtime's bundles go to (recorded at `register`, as iOS). */
  private fun recordEmitter() {
    AstryxWebBundleRouter.emitters[host.namespace] = this
  }

  /** The byte route's event (any thread; the engine queues it to the runtime), through the seam's event sink. */
  internal fun emitRequest(event: Map<String, Any>) {
    eventSink?.onRequest(
        event["requestId"] as String,
        event["name"] as String,
        event["path"] as String,
        event["query"] as String,
        event["hasRange"] as Boolean,
        event["rangeStart"] as Double,
        event["rangeEnd"] as Double,
    )
  }

  /** The runtime went away: it is no longer its namespace's `onRequest` emitter. */
  fun invalidate() {
    val namespace = host.namespace
    synchronized(AstryxWebBundleRouter.emitters) { if (AstryxWebBundleRouter.emitters[namespace] === this) AstryxWebBundleRouter.emitters.remove(namespace) }
  }

  internal companion object {
    /** Revision 2 of the spec: Android registers and serves bundled folders and answers the byte route. */
    const val MODULE_VERSION = 1
  }
}

/**
 * The byte route's process-wide pieces (step B): the pending table and the module instance of each runtime namespace
 * (its work object, the `onRequest` emitter; per-namespace, as the registry). `openCacheFile` resolves a `file` body inside the
 * runtime's AstryxFiles cache folder (storage/StorageSpace.filesCacheDir) — a regular file, never a link out of it.
 */
internal object AstryxWebBundleRouter {
  private const val TAG = "AstryxWebBundles"
  @Volatile private var appContext: android.content.Context? = null
  val emitters: MutableMap<String, AstryxWebBundlesWork> = java.util.Collections.synchronizedMap(HashMap())

  val requests: AstryxWebBundleRequests by lazy {
    AstryxWebBundleRequests(openCacheFile = { namespace, name ->
      val context = appContext
      if (context == null) null
      else runCatching {
            val directory = StorageSpace.filesCacheDir(context, namespace).canonicalFile
            val file = java.io.File(directory, name).canonicalFile
            if (!file.path.startsWith(directory.path + java.io.File.separator) || !file.isFile) null
            else java.io.FileInputStream(file) to file.length()
          }
          .getOrNull()
    })
  }

  fun attach(context: android.content.Context) {
    appContext = context.applicationContext
  }

  /**
   * A page's `GET /_app/<path>?<query>` on `record`'s origin (WebView's I/O thread; `path` is the checked request path,
   * the event carries the part under `/_app` as iOS does — test-vectors/web-bundles.json): records the request, emits
   * `onRequest` to the bundle's runtime module, waits for the answer (the time bound) and returns it; 404 `no-listener`
   * when no module of that runtime is alive, 504 `timeout` when none came, 405 for anything but GET.
   */
  fun serve(record: WebBundleRecord, method: String?, path: String, query: String, rangeHeader: String?): WebBundleAnswer {
    val base = AstryxWebBundleRequests.APP_ROUTE_HEADERS
    if (method?.uppercase() != "GET") return WebBundleAnswer(405, "text/plain", base + mapOf("Allow" to "GET", "Content-Length" to "0"), null, 0)
    val module = synchronized(emitters) { emitters[record.namespace] }
    if (module == null) return WebBundleAnswer(404, "text/plain", base + mapOf(AstryxWebBundleRules.ERROR_HEADER to "no-listener", "Content-Length" to "0"), null, 0)
    val pending = requests.begin(record.namespace, rangeHeader)
    // The emit can throw when the runtime is torn down between the lookup and the call (a reload racing a
    // request); an exception out of shouldInterceptRequest would take the app down, so the request is settled and
    // answered 503 `no-listener` instead (the native review's condition).
    val emitted = runCatching { module.emitRequest(requests.event(pending, record.name, AstryxWebBundleRules.appRoutePath(path), query)) }
    if (emitted.isFailure) {
      requests.stopped(pending)
      Log.w(TAG, "byte route: the runtime could not take the request (${emitted.exceptionOrNull()?.javaClass?.simpleName}); 503")
      return WebBundleAnswer(503, "text/plain", base + mapOf(AstryxWebBundleRules.ERROR_HEADER to "no-listener", "Content-Length" to "0"), null, 0)
    }
    return requests.await(pending) ?: WebBundleAnswer(504, "text/plain", base + mapOf(AstryxWebBundleRules.ERROR_HEADER to "timeout", "Content-Length" to "0"), null, 0)
  }
}
