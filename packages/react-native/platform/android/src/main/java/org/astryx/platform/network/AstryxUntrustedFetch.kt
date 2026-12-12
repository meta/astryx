// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxNetwork version 5, `fetchUntrusted`: one HTTPS request for a URL the app's code
// did not choose, from a client that presents NO identity — the platform's default TLS socket factory (never the
// identity key manager any other client of this process carries), no cookie jar, no cache, no shared credentials — and
// follows NO redirect
// (`followRedirects(false)`, `followSslRedirects(false)`: a 3xx is the answer; JavaScript decides each hop). Its own
// OkHttpClient, built once per process: React Native's OkHttpClientProvider clients always follow redirects with the
// identity attached, so this is a client of its own by design. The pure request rule (what is accepted, which headers
// go on the wire) is AstryxUntrustedFetchRule, JVM-tested; the body is read with the caller's opt-in cap (`maxBytes`;
// the platform caps nothing of its own) and returned base64.
package org.astryx.platform.network

import android.util.Base64
import java.io.IOException
import java.net.SocketTimeoutException
import java.util.Locale
import java.util.concurrent.TimeUnit
import okhttp3.CookieJar
import okhttp3.Headers
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request

/** The pure rules of an untrusted request (JVM-tested). */
internal object AstryxUntrustedFetchRule {
  /** Request headers never sent on this path, whatever the wrapper did (defence in depth: the wrapper drops them too). */
  private val DROPPED = setOf("cookie", "cookie2", "host", "content-length", "connection", "transfer-encoding", "origin", "referer", "keep-alive", "upgrade", "te", "trailer", "proxy-authorization", "proxy-connection", "proxy-authenticate")

  class Refusal(val reason: String, val message: String)

  /** The parsed URL when it may be requested here (https, a host, no credentials), else the refusal. */
  fun accept(url: String?): Pair<HttpUrl?, Refusal?> {
    val parsed = url?.toHttpUrlOrNull() ?: return null to Refusal("invalid-url", "fetchUntrusted takes an absolute https URL")
    if (parsed.scheme != "https") return null to Refusal("invalid-url", "fetchUntrusted takes https only")
    if (parsed.host.isEmpty()) return null to Refusal("invalid-url", "fetchUntrusted takes a URL with a host")
    if (parsed.username.isNotEmpty() || parsed.password.isNotEmpty()) return null to Refusal("invalid-url", "fetchUntrusted takes a URL without credentials")
    return parsed to null
  }

  /** `GET` or `HEAD` (upper-cased), else the refusal. */
  fun method(method: String?): Pair<String?, Refusal?> {
    val upper = (method ?: "GET").uppercase(Locale.ROOT)
    return if (upper == "GET" || upper == "HEAD") upper to null else null to Refusal("invalid-request", "fetchUntrusted sends GET or HEAD")
  }

  /** Whether a request header goes on the wire: not in the dropped set, not `proxy-*`, a non-empty name, no line break in the value. */
  fun sendsHeader(name: String, value: String): Boolean {
    val lower = name.trim().lowercase(Locale.ROOT)
    return lower.isNotEmpty() && lower !in DROPPED && !lower.startsWith("proxy-") && !value.contains('\r') && !value.contains('\n')
  }

  /** Whether a runtime may call this path: the app's own only (a Preview project's requests go through its own network policy). */
  fun allowsNamespace(namespace: String): Boolean = namespace == org.astryx.platform.storage.StorageNamespace.APP

  /** Whether `read` bytes so far exceed the caller's cap (`maxBytes` ≤ 0: no cap). */
  fun exceeds(read: Long, maxBytes: Long): Boolean = maxBytes > 0 && read > maxBytes
}

/** The identity-less client and the request it runs. */
internal object AstryxUntrustedFetch {
  class Header(val name: String, val value: String)

  class Outcome(val status: String, val reason: String, val message: String, val httpStatus: Int, val statusText: String, val headers: List<Header>, val url: String, val bodyBase64: String, val bytes: Long)

  @Volatile private var base: OkHttpClient? = null

  /** The one client: default TLS (no identity key manager), no cookies, no cache, no redirects. Timeouts are per call. */
  private fun base(): OkHttpClient =
      base
          ?: synchronized(this) {
            base
                ?: OkHttpClient.Builder()
                    .followRedirects(false)
                    .followSslRedirects(false)
                    .cookieJar(CookieJar.NO_COOKIES)
                    .cache(null)
                    .build()
                    .also { base = it }
          }

  private fun error(reason: String, message: String, url: String) = Outcome("error", reason, message, 0, "", emptyList(), url, "", 0)

  /**
   * Runs one request synchronously on the caller's thread (the module calls it off the main thread). `headers` are the
   * wrapper's, sanitized again here; `maxBytes` ≤ 0 means no cap.
   */
  fun run(url: String?, method: String?, headers: List<Header>, connectTimeoutMs: Long, totalTimeoutMs: Long, maxBytes: Long): Outcome {
    val (parsed, urlRefusal) = AstryxUntrustedFetchRule.accept(url)
    if (parsed == null) return error(urlRefusal!!.reason, urlRefusal.message, url ?: "")
    val (verb, methodRefusal) = AstryxUntrustedFetchRule.method(method)
    if (verb == null) return error(methodRefusal!!.reason, methodRefusal.message, parsed.toString())
    val sent = Headers.Builder()
    for (header in headers) if (AstryxUntrustedFetchRule.sendsHeader(header.name, header.value)) sent.add(header.name.trim(), header.value)
    val client = base().newBuilder().connectTimeout(maxOf(1, connectTimeoutMs), TimeUnit.MILLISECONDS).callTimeout(maxOf(1, totalTimeoutMs), TimeUnit.MILLISECONDS).readTimeout(maxOf(1, totalTimeoutMs), TimeUnit.MILLISECONDS).build()
    val request = Request.Builder().url(parsed).method(verb, null).headers(sent.build()).build()
    return try {
      client.newCall(request).execute().use { response ->
        val out = ArrayList<Header>()
        for (i in 0 until response.headers.size) out.add(Header(response.headers.name(i), response.headers.value(i)))
        var body = ByteArray(0)
        if (verb != "HEAD") {
          val source = response.body?.byteStream()
          if (source != null) {
            val buffer = java.io.ByteArrayOutputStream()
            val chunk = ByteArray(16 * 1024)
            var total = 0L
            while (true) {
              val n = source.read(chunk)
              if (n < 0) break
              total += n
              if (AstryxUntrustedFetchRule.exceeds(total, maxBytes)) return error("too-large", "The body passed the caller's maxBytes ($maxBytes)", parsed.toString())
              buffer.write(chunk, 0, n)
            }
            body = buffer.toByteArray()
          }
        }
        Outcome("ok", "", "", response.code, response.message, out, parsed.toString(), Base64.encodeToString(body, Base64.NO_WRAP), body.size.toLong())
      }
    } catch (timeout: SocketTimeoutException) {
      error("timeout", "The request timed out", parsed.toString())
    } catch (io: IOException) {
      if (io.message?.contains("timeout", ignoreCase = true) == true) error("timeout", "The request timed out", parsed.toString())
      else error("network", io.javaClass.simpleName, parsed.toString())
    } catch (other: Exception) {
      error("error", other.javaClass.simpleName, parsed.toString())
    }
  }
}
