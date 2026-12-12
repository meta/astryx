// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Serves a bundle view's own origin from `shouldInterceptRequest` (AstryxWebView;
// docs/architecture/web-bundled-origin.md §7, step A) — the Android twin of the iOS scheme handler's file route. Pure
// over an `AssetSource` (the app's AssetManager in the view; an in-memory map in AstryxWebBundleServerTest), so every
// answer is JVM-tested: the checked path, 404 with no body for a refused/missing path or an unknown extension, 405 for
// anything but GET/HEAD, 206/416 for one Range header, and on every answer `X-Content-Type-Options: nosniff`,
// `Cache-Control: no-store`, `Accept-Ranges: bytes`, `Content-Length`, the Content Security Policy — never a CORS header
// (an opaque-origin frame can read no answer). The byte route (`/_app/`) is AstryxWebBundleRouter's (step B); 404 `no-route` where none is wired.
// Bodies are streams over the asset (a bounded window for a range): no size cap, bounded memory.
package org.astryx.platform.web

import java.io.InputStream

/** Where a bundle's files come from: `open` gives the stream and the length of `<resource>/<path>` or null when there is no such file. */
internal fun interface AssetSource {
  fun open(path: String): Pair<InputStream, Long>?
}

internal object AstryxWebBundleServer {
  /** One answer: status and reason, the media type (and charset for text), the headers beyond the type, and a body (null: none). */
  data class Answer(val status: Int, val reason: String, val mimeType: String, val encoding: String?, val headers: Map<String, String>, val body: InputStream?, val length: Long)

  private fun empty(status: Int, reason: String, extra: Map<String, String> = emptyMap()): Answer =
      Answer(status, reason, "text/plain", "utf-8", baseHeaders(0) + extra, null, 0)

  private fun baseHeaders(length: Long): Map<String, String> =
      mapOf("X-Content-Type-Options" to "nosniff", "Cache-Control" to "no-store", "Accept-Ranges" to "bytes", "Content-Length" to length.toString())

  /**
   * The answer for `method` `encodedPath` (the request URL's percent-encoded path) with `rangeHeader` from the bundle
   * folder `assets` (already the view's own origin: the caller checked the host). `headOnly` strips the body for HEAD.
   */
  fun answer(method: String?, encodedPath: String?, rangeHeader: String?, assets: AssetSource, appRoute: ((path: String) -> Answer)? = null): Answer {
    val verb = method?.uppercase() ?: "GET"
    if (verb != "GET" && verb != "HEAD") return empty(405, "Method Not Allowed", mapOf("Allow" to "GET, HEAD"))
    val path = AstryxWebBundleRules.checkedPath(encodedPath) ?: return empty(404, "Not Found")
    // Step B: the byte route (an onRequest event the app answers, AstryxWebBundleRouter); 404 where no route is wired.
    if (AstryxWebBundleRules.isAppRoute(path)) return appRoute?.invoke(path) ?: empty(404, "Not Found", mapOf(AstryxWebBundleRules.ERROR_HEADER to "no-route"))
    val mime = AstryxWebBundleRules.mimeType(path) ?: return empty(404, "Not Found")
    val (stream, total) = assets.open(path.substring(1)) ?: return empty(404, "Not Found")
    val encoding = if (AstryxWebBundleRules.isText(mime)) "utf-8" else null
    val extra = HashMap<String, String>()
    // Every served answer (not only HTML: an SVG/XML document runs script and inherits nothing when loaded top-level).
    extra["Content-Security-Policy"] = AstryxWebBundleRules.CONTENT_SECURITY_POLICY
    val range = AstryxWebBundleRules.parseRange(rangeHeader, total)
    if (range.present && range.valid && !range.satisfiable) {
      stream.close()
      return empty(416, "Range Not Satisfiable", mapOf("Content-Range" to "bytes */$total"))
    }
    if (range.present && range.valid && range.satisfiable) {
      val length = range.end - range.start + 1
      skipFully(stream, range.start)
      extra["Content-Range"] = "bytes ${range.start}-${range.end}/$total"
      val body: InputStream? = if (verb == "HEAD") stream.also { it.close() }.let { null } else BoundedStream(stream, length)
      return Answer(206, "Partial Content", mime, encoding, baseHeaders(length) + extra, body, length)
    }
    val body: InputStream? = if (verb == "HEAD") stream.also { it.close() }.let { null } else stream
    return Answer(200, "OK", mime, encoding, baseHeaders(total) + extra, body, total)
  }

  private fun skipFully(stream: InputStream, count: Long) {
    var left = count
    while (left > 0) {
      val skipped = stream.skip(left)
      if (skipped <= 0) {
        if (stream.read() < 0) return
        left -= 1
      } else {
        left -= skipped
      }
    }
  }

  /** A byte-route answer (AstryxWebBundleRouter) as this server's Answer: the app's type and status, its headers, its body. */
  fun fromRoute(answer: WebBundleAnswer): Answer {
    val headers = HashMap(answer.headers)
    if (answer.length != null && !headers.containsKey("Content-Length")) headers["Content-Length"] = answer.length.toString()
    val reason = when (answer.status) { 200 -> "OK"; 206 -> "Partial Content"; 404 -> "Not Found"; 405 -> "Method Not Allowed"; 416 -> "Range Not Satisfiable"; 504 -> "Gateway Timeout"; in 200..299 -> "OK"; in 400..499 -> "Error"; else -> "Server Error" }
    val mime = answer.contentType.substringBefore(';').trim()
    val charset = Regex("charset=([A-Za-z0-9_-]+)", RegexOption.IGNORE_CASE).find(answer.contentType)?.groupValues?.get(1)
    return Answer(answer.status, reason, mime, charset ?: (if (AstryxWebBundleRules.isText(mime)) "utf-8" else null), headers, answer.body, answer.length ?: -1)
  }

  /** The first `remaining` bytes of `inner`, then end of stream (a range's window). */
  internal class BoundedStream(private val inner: InputStream, private var remaining: Long) : InputStream() {
    override fun read(): Int {
      if (remaining <= 0) return -1
      val b = inner.read()
      if (b >= 0) remaining -= 1
      return b
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
      if (remaining <= 0) return -1
      val n = inner.read(buffer, offset, minOf(length.toLong(), remaining).toInt())
      if (n > 0) remaining -= n
      return n
    }

    override fun available(): Int = minOf(inner.available().toLong(), remaining).toInt()

    override fun close() = inner.close()
  }
}
