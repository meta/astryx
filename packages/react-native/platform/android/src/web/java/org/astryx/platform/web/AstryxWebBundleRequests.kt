// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The byte route of a bundle view on Android (docs/architecture/web-bundled-origin.md
// §7, step B; the iOS twin is the pending table in ios/web/AstryxWebBundlesWork.mm): a page's `GET
// /_app/<path>?<query>` on its bundle origin reaches `shouldInterceptRequest` on WebView's I/O thread, which must
// answer synchronously — so the request is recorded under a random 128-bit id, `onRequest` is emitted to the module
// instance of the bundle's runtime, and the I/O thread WAITS (at most the respond bound, 10 s — it holds one of
// WebView's shared interception threads) for the app's `respond`; then the WebResourceResponse is built from the
// answer: a UTF-8 `text`, one `base64` body, a `file` of the runtime's AstryxFiles cache (streamed from disk with the
// request's Range cut here), or `isStream` — a body the app's `write` chunks fill and `end` closes, read by Chromium as they come
// (an idle bound, 30 s: a stream with no `write`/`end` for that long fails with an I/O error). Every answer carries
// `Content-Security-Policy: sandbox` (an app-served document gets an opaque origin), nosniff, no-store, never a CORS
// header. No answer within the bound → 504 `X-Astryx-Error: timeout`; no module of the runtime alive → 404
// `no-listener`; an answer from another runtime, or to an unknown, answered or stopped id → `no-request`. GET only
// (405 otherwise, no event: the route never has a side effect; writes stay on the channel). Nothing is buffered
// beyond the chunks in flight: no size cap of the platform's own. The state machine is pure and JVM-tested
// (AstryxWebBundleRequestsTest) through injected time; the module and the view supply the threads.
package org.astryx.platform.web

import java.io.IOException
import java.io.InputStream
import java.security.SecureRandom
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/** One answer the app gave (`respond`), before the body is read. */
internal data class WebBundleAnswer(val status: Int, val contentType: String, val headers: Map<String, String>, val body: InputStream?, val length: Long?)

/** The byte-route pending table: requests by id, each awaiting its runtime's answer. Thread-safe. */
internal class AstryxWebBundleRequests(
    /**
     * The time bound in ms a request WAITS for the app's `respond` (10 s shipped; short in tests): every waiting request
     * holds one of WebView's interception threads, shared by every WebView of the app, so the app answers quickly and
     * streams large bodies (`isStream`) rather than computing them first.
     */
    private val timeoutMs: Long = DEFAULT_RESPOND_TIMEOUT_MS,
    /** The idle bound in ms of a stream body between `write`s and `end` (30 s shipped). */
    private val idleTimeoutMs: Long = DEFAULT_IDLE_TIMEOUT_MS,
    /** Resolves a `file` body: the runtime's AstryxFiles cache name → (stream, total) or null. */
    private val openCacheFile: (namespace: String, name: String) -> Pair<InputStream, Long>? = { _, _ -> null },
) {
  enum class State { WAITING, STREAMING, SETTLED }

  /** An open request: its id, the runtime whose module answers it, the Range it came with, and the answer slot. */
  inner class Pending(val requestId: String, val namespace: String, val rangeHeader: String?) {
    @Volatile var state: State = State.WAITING
    val answered = CountDownLatch(1)
    @Volatile var answer: WebBundleAnswer? = null
    /** The stream body's chunks (`write`), EOF (`end`: the empty array) — read by Chromium as they come. */
    val chunks = LinkedBlockingQueue<ByteArray>()
    @Volatile var lastActivity: Long = System.nanoTime()

    fun settle() {
      state = State.SETTLED
      synchronized(table) { table.remove(requestId) }
    }
  }

  private val table = HashMap<String, Pending>()
  private val random = SecureRandom()

  /** Records a request of `namespace` and answers its id (random, URL-safe base64 of 16 bytes). */
  fun begin(namespace: String, rangeHeader: String?): Pending {
    val bytes = ByteArray(16).also { random.nextBytes(it) }
    val id = java.util.Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
    val pending = Pending(id, namespace, rangeHeader)
    synchronized(table) { table[id] = pending }
    return pending
  }

  /** The event payload for `onRequest` (a suffix range rides as no range: the app knows the total). */
  fun event(pending: Pending, name: String, path: String, query: String): Map<String, Any> {
    val range = AstryxWebBundleRules.parseRange(pending.rangeHeader, Long.MAX_VALUE)
    val suffix = pending.rangeHeader?.replace(" ", "")?.lowercase()?.startsWith("bytes=-") == true
    val hasRange = range.present && range.valid && !suffix
    val openEnd = pending.rangeHeader?.replace(" ", "")?.endsWith("-") == true
    return mapOf(
        "requestId" to pending.requestId,
        "name" to name,
        "path" to path,
        "query" to query,
        "hasRange" to hasRange,
        "rangeStart" to (if (hasRange) range.start.toDouble() else 0.0),
        "rangeEnd" to (if (hasRange && !openEnd) range.end.toDouble() else -1.0),
    )
  }

  /** Waits for the app's answer (the I/O thread): the answer, or null after the time bound (the caller serves 504). */
  fun await(pending: Pending): WebBundleAnswer? {
    if (!pending.answered.await(timeoutMs, TimeUnit.MILLISECONDS)) {
      if (pending.state == State.WAITING) {
        pending.settle()
        return null
      }
    }
    return pending.answer
  }

  /** The pending request `requestId` of runtime `namespace` in `state`, or null (`no-request`). */
  private fun pendingFor(requestId: String?, namespace: String, state: State): Pending? {
    if (requestId.isNullOrEmpty()) return null
    val pending = synchronized(table) { table[requestId] } ?: return null
    if (pending.namespace != namespace || pending.state != state) return null
    return pending
  }

  /** `respond`: the app's answer for `requestId`; `(status, reason, message)` as the spec's result. */
  fun respond(
      namespace: String,
      requestId: String?,
      contentType: String?,
      status: Int?,
      text: String?,
      base64: String?,
      file: String?,
      isStream: Boolean,
      contentRange: Triple<Double, Double, Double>?,
      errorCode: String?,
  ): Triple<String, String, String> {
    val pending = pendingFor(requestId, namespace, State.WAITING) ?: return NO_REQUEST
    if (contentType.isNullOrEmpty() || !contentType.contains('/') || contentType.any { it.code < 0x20 || it.code == 0x7F }) return invalid("contentType is a media type (type/subtype).")
    val kinds = listOf(text != null, base64 != null, file != null, isStream).count { it }
    if (kinds != 1) return invalid("body is exactly one of text, base64, file or isStream.")
    var code = status ?: 200
    if (code < 200 || code > 599) return invalid("status is an HTTP status from 200 to 599.")
    val headers = HashMap(APP_ROUTE_HEADERS)
    if (!errorCode.isNullOrEmpty()) {
      if (!errorCode.all { it in 'a'..'z' || it in 'A'..'Z' || it in '0'..'9' || it == '-' || it == '_' || it == '.' }) return invalid("errorCode is a token (letters, digits, - _ .).")
      headers[AstryxWebBundleRules.ERROR_HEADER] = errorCode
    }
    if (contentRange != null) {
      val (start, end, total) = contentRange
      if (start < 0 || end < start || total <= end || start != Math.floor(start) || end != Math.floor(end) || total != Math.floor(total)) return invalid("contentRange is {start, end, total} with 0 ≤ start ≤ end < total.")
      headers["Content-Range"] = "bytes ${start.toLong()}-${end.toLong()}/${total.toLong()}"
      if (status == null) code = 206
    }
    if (file != null) {
      if (file.isEmpty() || file.contains('/') || file.contains('\\') || file.startsWith(".") || file.any { it.code < 0x20 || it.code == 0x7F }) return invalid("file is an AstryxFiles cache name: no path separators, not starting with a dot.")
      val (stream, total) = openCacheFile(namespace, file) ?: return Triple("error", "not-found", "No such file in this runtime's cache.")
      val range = AstryxWebBundleRules.parseRange(pending.rangeHeader, total)
      if (contentRange == null && range.present && range.valid && !range.satisfiable) {
        stream.close()
        headers["Content-Range"] = "bytes */$total"
        deliver(pending, WebBundleAnswer(416, contentType, headers, null, 0))
        return OK
      }
      if (contentRange == null && range.present && range.valid) {
        skip(stream, range.start)
        headers["Content-Range"] = "bytes ${range.start}-${range.end}/$total"
        val length = range.end - range.start + 1
        deliver(pending, WebBundleAnswer(if (status != null) code else 206, contentType, headers, AstryxWebBundleServer.BoundedStream(stream, length), length))
        return OK
      }
      deliver(pending, WebBundleAnswer(code, contentType, headers, if (total == 0L) null else stream, total))
      return OK
    }
    if (isStream) {
      pending.state = State.STREAMING
      pending.lastActivity = System.nanoTime()
      pending.answer = WebBundleAnswer(code, contentType, headers, StreamBody(pending), null)
      pending.answered.countDown()
      return OK
    }
    val body: ByteArray =
        if (text != null) text.toByteArray(Charsets.UTF_8)
        else runCatching { if (base64!!.isEmpty()) ByteArray(0) else java.util.Base64.getDecoder().decode(base64) }.getOrNull() ?: return invalid("base64 did not decode.")
    deliver(pending, WebBundleAnswer(code, contentType, headers, if (body.isEmpty()) null else body.inputStream(), body.size.toLong()))
    return OK
  }

  /** `write`: one more chunk of a stream body. */
  fun write(namespace: String, requestId: String?, base64: String?): Triple<String, String, String> {
    val pending = pendingFor(requestId, namespace, State.STREAMING) ?: return NO_REQUEST
    val chunk = runCatching { if (base64.isNullOrEmpty()) ByteArray(0) else java.util.Base64.getDecoder().decode(base64) }.getOrNull() ?: return invalid("base64 did not decode.")
    pending.lastActivity = System.nanoTime()
    if (chunk.isNotEmpty()) pending.chunks.put(chunk)
    return OK
  }

  /** `end`: the stream body is complete. */
  fun end(namespace: String, requestId: String?): Triple<String, String, String> {
    val pending = pendingFor(requestId, namespace, State.STREAMING) ?: return NO_REQUEST
    pending.settle()
    pending.chunks.put(EOF)
    return OK
  }

  /** Chromium stopped reading (the view went, the page navigated): the request is forgotten. */
  fun stopped(pending: Pending) {
    pending.settle()
    pending.chunks.offer(EOF)
  }

  private fun deliver(pending: Pending, answer: WebBundleAnswer) {
    pending.settle()
    pending.answer = answer
    pending.answered.countDown()
  }

  private fun skip(stream: InputStream, count: Long) {
    var left = count
    while (left > 0) {
      val skipped = stream.skip(left)
      if (skipped <= 0) {
        if (stream.read() < 0) return
        left -= 1
      } else left -= skipped
    }
  }

  /**
   * A stream body: Chromium reads the chunks `write` put as they come; `end` ends it; no chunk for the time bound
   * since the last activity fails the read (an I/O error ends the resource, as iOS fails its task).
   */
  inner class StreamBody(private val pending: Pending) : InputStream() {
    private var current: ByteArray? = null
    private var offset = 0
    private var ended = false

    private fun fill(): Boolean {
      if (ended) return false
      while (current == null || offset >= current!!.size) {
        val next = pending.chunks.poll(idleTimeoutMs, TimeUnit.MILLISECONDS)
        if (next == null) {
          if (pending.state == State.SETTLED && pending.chunks.isEmpty()) {
            ended = true
            return false
          }
          pending.settle()
          throw IOException("The byte route's stream had no write or end within the time bound.")
        }
        if (next === EOF) {
          ended = true
          return false
        }
        current = next
        offset = 0
      }
      return true
    }

    override fun read(): Int {
      if (!fill()) return -1
      return current!![offset++].toInt() and 0xFF
    }

    override fun read(buffer: ByteArray, off: Int, len: Int): Int {
      if (len == 0) return 0
      if (!fill()) return -1
      val n = minOf(len, current!!.size - offset)
      System.arraycopy(current!!, offset, buffer, off, n)
      offset += n
      return n
    }

    override fun close() {
      stopped(pending)
    }
  }

  companion object {
    const val DEFAULT_RESPOND_TIMEOUT_MS = 10_000L
    const val DEFAULT_IDLE_TIMEOUT_MS = 30_000L
    /** Every byte-route answer is sandboxed: an app-served document gets an opaque origin and never runs as the bundle origin. */
    val APP_ROUTE_HEADERS: Map<String, String> = mapOf("Content-Security-Policy" to "sandbox", "X-Content-Type-Options" to "nosniff", "Cache-Control" to "no-store", "Accept-Ranges" to "bytes")
    val OK = Triple("ok", "", "")
    val NO_REQUEST = Triple("error", "no-request", "No open request of this runtime has that id (answered, stopped or never asked).")
    private fun invalid(message: String) = Triple("error", "invalid-config", message)
    /** The end-of-stream marker (identity-compared). */
    private val EOF = ByteArray(0)
  }
}
