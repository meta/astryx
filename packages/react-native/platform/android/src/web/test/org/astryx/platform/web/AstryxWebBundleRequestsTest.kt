// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the byte route's pending table (AstryxWebBundleRequests; docs/architecture/web-bundled-origin.md §7,
// step B; iOS's AstryxWebBundleSchemeHandlerTests hold the same intents): a request is answered once, by its own
// runtime only; the body kinds (text, base64, file with the Range cut here, a stream of write chunks ended by end);
// the answer's headers (sandbox, nosniff, no-store, the error token, Content-Range); invalid answers refused as
// invalid-config; the time bound (no answer → null → 504; an idle stream fails its read); the event's range fields.
package org.astryx.platform.web

import java.io.ByteArrayInputStream
import java.io.IOException
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebBundleRequestsTest {
  private val cacheFile = ByteArray(100) { it.toByte() }
  private val requests = AstryxWebBundleRequests(timeoutMs = 300, idleTimeoutMs = 300, openCacheFile = { ns, name -> if (ns == "app" && name == "doc.bin") ByteArrayInputStream(cacheFile) to 100L else null })
  private val ok = AstryxWebBundleRequests.OK
  private val noRequest = AstryxWebBundleRequests.NO_REQUEST

  private fun respond(p: AstryxWebBundleRequests.Pending, ns: String = "app", type: String? = "application/json", status: Int? = null, text: String? = null, base64: String? = null, file: String? = null, stream: Boolean = false, range: Triple<Double, Double, Double>? = null, errorCode: String? = null) =
      requests.respond(ns, p.requestId, type, status, text, base64, file, stream, range, errorCode)

  @Test
  fun aTextAnswerIsDeliveredOnceWithTheSandboxHeaders() {
    val p = requests.begin("app", null)
    assertTrue(p.requestId.length >= 22)
    assertEquals(ok, respond(p, text = "{\"a\":1}"))
    val answer = requests.await(p)!!
    assertEquals(200, answer.status)
    assertEquals("application/json", answer.contentType)
    assertEquals("sandbox", answer.headers["Content-Security-Policy"])
    assertEquals("nosniff", answer.headers["X-Content-Type-Options"])
    assertEquals("no-store", answer.headers["Cache-Control"])
    assertFalse(answer.headers.keys.any { it.lowercase().startsWith("access-control-") })
    assertEquals(7L, answer.length)
    assertArrayEquals("{\"a\":1}".toByteArray(), answer.body!!.readBytes())
    // Answered once: a second answer, a write or an end finds no request.
    assertEquals(noRequest, respond(p, text = "again"))
    assertEquals(noRequest, requests.write("app", p.requestId, "AA=="))
    assertEquals(noRequest, requests.end("app", p.requestId))
  }

  @Test
  fun onlyTheRequestsOwnRuntimeAnswersIt() {
    val p = requests.begin("app", null)
    assertEquals(noRequest, respond(p, ns = "preview-0123456789abcdef", text = "x"))
    assertEquals(noRequest, requests.respond("app", "nope", "text/plain", null, "x", null, null, false, null, null))
    assertEquals(noRequest, requests.respond("app", null, "text/plain", null, "x", null, null, false, null, null))
    assertEquals(ok, respond(p, text = "x"))
  }

  @Test
  fun invalidAnswersAreRefusedAndTheRequestStaysOpen() {
    val p = requests.begin("app", null)
    assertEquals("invalid-config", respond(p, type = "nope", text = "x").second)
    assertEquals("invalid-config", respond(p, type = "").second)
    assertEquals("invalid-config", respond(p).second) // no body kind
    assertEquals("invalid-config", respond(p, text = "a", base64 = "YQ==").second) // two kinds
    assertEquals("invalid-config", respond(p, text = "a", status = 199).second)
    assertEquals("invalid-config", respond(p, text = "a", status = 600).second)
    assertEquals("invalid-config", respond(p, text = "a", errorCode = "bad token").second)
    assertEquals("invalid-config", respond(p, text = "a", range = Triple(5.0, 4.0, 10.0)).second)
    assertEquals("invalid-config", respond(p, text = "a", range = Triple(0.0, 10.0, 10.0)).second)
    assertEquals("invalid-config", respond(p, text = "a", range = Triple(0.5, 1.0, 10.0)).second)
    assertEquals("invalid-config", respond(p, base64 = "***").second)
    assertEquals("invalid-config", respond(p, file = "../x").second)
    assertEquals("invalid-config", respond(p, file = ".hidden").second)
    assertEquals("not-found", respond(p, file = "missing.bin").second)
    // Still open: a good answer lands.
    assertEquals(ok, respond(p, base64 = java.util.Base64.getEncoder().encodeToString(byteArrayOf(1, 2, 3)), status = 201, errorCode = "made"))
    val answer = requests.await(p)!!
    assertEquals(201, answer.status)
    assertEquals("made", answer.headers[AstryxWebBundleRules.ERROR_HEADER])
    assertArrayEquals(byteArrayOf(1, 2, 3), answer.body!!.readBytes())
  }

  @Test
  fun aContentRangeTheAppCutItselfIs206ByDefault() {
    val p = requests.begin("app", null)
    assertEquals(ok, respond(p, text = "ab", range = Triple(0.0, 1.0, 10.0)))
    val answer = requests.await(p)!!
    assertEquals(206, answer.status)
    assertEquals("bytes 0-1/10", answer.headers["Content-Range"])
    val q = requests.begin("app", null)
    assertEquals(ok, respond(q, text = "ab", status = 200, range = Triple(0.0, 1.0, 10.0)))
    assertEquals(200, requests.await(q)!!.status) // an explicit status wins
  }

  @Test
  fun aFileBodyIsCutToTheRequestsRangeHere() {
    val whole = requests.begin("app", null)
    assertEquals(ok, respond(whole, type = "application/octet-stream", file = "doc.bin"))
    val all = requests.await(whole)!!
    assertEquals(200, all.status)
    assertEquals(100L, all.length)
    assertArrayEquals(cacheFile, all.body!!.readBytes())
    val part = requests.begin("app", "bytes=10-19")
    assertEquals(ok, respond(part, type = "application/octet-stream", file = "doc.bin"))
    val window = requests.await(part)!!
    assertEquals(206, window.status)
    assertEquals("bytes 10-19/100", window.headers["Content-Range"])
    assertEquals(10L, window.length)
    assertArrayEquals(cacheFile.copyOfRange(10, 20), window.body!!.readBytes())
    val beyond = requests.begin("app", "bytes=100-")
    assertEquals(ok, respond(beyond, type = "application/octet-stream", file = "doc.bin"))
    val none = requests.await(beyond)!!
    assertEquals(416, none.status)
    assertEquals("bytes */100", none.headers["Content-Range"])
    assertNull(none.body)
    // The app's own contentRange on a file body wins over the request's Range.
    val own = requests.begin("app", "bytes=0-1")
    assertEquals(ok, respond(own, type = "application/octet-stream", file = "doc.bin", range = Triple(0.0, 99.0, 100.0)))
    assertEquals("bytes 0-99/100", requests.await(own)!!.headers["Content-Range"])
  }

  @Test
  fun aStreamIsReadAsItsChunksComeAndEndsWithEnd() {
    val p = requests.begin("app", null)
    assertEquals(ok, respond(p, type = "text/plain", stream = true))
    val answer = requests.await(p)!!
    assertEquals(200, answer.status)
    assertNull(answer.length)
    val body = answer.body!!
    val enc = java.util.Base64.getEncoder()
    assertEquals(ok, requests.write("app", p.requestId, enc.encodeToString("hel".toByteArray())))
    assertEquals(ok, requests.write("app", p.requestId, enc.encodeToString("lo".toByteArray())))
    assertEquals(ok, requests.write("app", p.requestId, "")) // an empty chunk is fine
    assertEquals("invalid-config", requests.write("app", p.requestId, "***").second)
    assertEquals(noRequest, requests.write("preview-0123456789abcdef", p.requestId, "AA=="))
    assertEquals(noRequest, respond(p, text = "x")) // no longer waiting: a second respond finds nothing
    assertEquals(ok, requests.end("app", p.requestId))
    assertEquals(noRequest, requests.end("app", p.requestId))
    assertArrayEquals("hello".toByteArray(), body.readBytes())
  }

  @Test
  fun noAnswerWithinTheBoundIsNullAndAnIdleStreamFailsItsRead() {
    val p = requests.begin("app", null)
    assertNull(requests.await(p)) // 504 at the caller
    assertEquals(noRequest, respond(p, text = "late"))
    val s = requests.begin("app", null)
    assertEquals(ok, respond(s, type = "text/plain", stream = true))
    val body = requests.await(s)!!.body!!
    assertEquals(ok, requests.write("app", s.requestId, java.util.Base64.getEncoder().encodeToString("a".toByteArray())))
    assertEquals('a'.code, body.read())
    var failed = false
    try {
      body.read()
    } catch (error: IOException) {
      failed = true
    }
    assertTrue("an idle stream fails its read after the bound", failed)
    assertEquals(noRequest, requests.end("app", s.requestId))
  }

  @Test
  fun theEventCarriesTheRangeTheAppCanUse() {
    val none = requests.event(requests.begin("app", null), "viewer", "/data", "")
    assertEquals(false, none["hasRange"])
    assertEquals("viewer", none["name"])
    assertEquals("/data", none["path"])
    val closed = requests.event(requests.begin("app", "bytes=10-19"), "viewer", "/data", "x=1")
    assertEquals(true, closed["hasRange"])
    assertEquals(10.0, closed["rangeStart"])
    assertEquals(19.0, closed["rangeEnd"])
    assertEquals("x=1", closed["query"])
    val open = requests.event(requests.begin("app", "bytes=10-"), "viewer", "/data", "")
    assertEquals(true, open["hasRange"])
    assertEquals(-1.0, open["rangeEnd"])
    // A suffix range needs the total the app knows: it rides as no range (a file body re-reads the header).
    val suffix = requests.event(requests.begin("app", "bytes=-5"), "viewer", "/data", "")
    assertEquals(false, suffix["hasRange"])
    assertNotNull(suffix["requestId"])
  }
}
