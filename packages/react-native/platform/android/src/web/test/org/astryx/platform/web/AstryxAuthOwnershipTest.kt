// Copyright (c) Meta Platforms, Inc. and affiliates.

// A Preview project's callback must name its own namespace (AuthSession 4): the vectors of the
// iOS XCTest (AstryxAuthCallbackOwnership).
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AstryxAuthOwnershipTest {
  private val project = "preview-0123456789abcdef"

  @Test
  fun theCallbackPathIsASegmentBoundary() {
    org.junit.Assert.assertTrue(AstryxAuthSessionModule.pathUnder("/done", "/done"))
    org.junit.Assert.assertTrue(AstryxAuthSessionModule.pathUnder("/done/x", "/done"))
    org.junit.Assert.assertFalse(AstryxAuthSessionModule.pathUnder("/done-evil", "/done"))
    org.junit.Assert.assertTrue(AstryxAuthSessionModule.pathUnder("/done/x", "/done/"))
    org.junit.Assert.assertFalse(AstryxAuthSessionModule.pathUnder("/done", "/done/"))
  }

  @Test
  fun theStateRoundTripsOnlyWithThisSessionsNonce() {
    val nonce = ByteArray(16) { it.toByte() }
    val other = ByteArray(16) { (it + 1).toByte() }
    val bytes = AstryxAuthSessionModule.wrappedBytes(nonce, "caller-state-é")
    org.junit.Assert.assertEquals("caller-state-é", AstryxAuthSessionModule.stateFrom(nonce, bytes))
    assertNull(AstryxAuthSessionModule.stateFrom(other, bytes))
    assertNull(AstryxAuthSessionModule.stateFrom(nonce, bytes.copyOfRange(0, 8)))
    assertNull(AstryxAuthSessionModule.stateFrom(nonce, null))
    // A forged callback carrying the caller's own (unwrapped) state never matches.
    assertNull(AstryxAuthSessionModule.stateFrom(nonce, "caller-state-é".toByteArray(Charsets.UTF_8)))
    org.junit.Assert.assertEquals("", AstryxAuthSessionModule.stateFrom(nonce, AstryxAuthSessionModule.wrappedBytes(nonce, "")))
  }

  @Test
  fun aProjectsStatefulSignInNeedsItsStateAndTheAppsNeedsTheAuthTabWithoutOne() {
    val sixteen = "0123456789abcdef"
    // A Preview project: a state of at least 16 characters, or no stateful sign-in (as iOS).
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = false, state = null, authTab = true))
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = false, state = "0123456789abcde", authTab = true))
    assertNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = false, state = sixteen, authTab = false))
    // The Addendum-1 SSO vector: a project's __sso__ flight with no callback_state never starts.
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = false, state = null, authTab = false, parameter = "callback_state"))
    // The app's own: without a state only through the Auth Tab.
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = true, state = null, authTab = false))
    assertNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = true, state = null, authTab = true))
    assertNull(AstryxAuthSessionModule.stateRefusal(stateless = false, isApp = true, state = "short", authTab = false))
    // Stateless flights have their own rules (Auth Tab + a listed host).
    assertNull(AstryxAuthSessionModule.stateRefusal(stateless = true, isApp = false, state = null, authTab = true))
    // No state to check: only the Auth Tab's own result is the session's, never the exported activity's hand-off.
    org.junit.Assert.assertTrue(AstryxAuthSessionModule.acceptsWithoutState(viaAuthTab = true))
    org.junit.Assert.assertFalse(AstryxAuthSessionModule.acceptsWithoutState(viaAuthTab = false))
    // A stateful project callback naming no namespace is refused whether or not a nonce exists (stateful from the request).
    org.junit.Assert.assertEquals("redirect-not-owned", AstryxAuthSessionModule.ownershipProblem(null, "preview-0123456789abcdef", stateful = true))
  }

  @Test
  fun aProjectsStatefulCallbackMustNameItsOwnNamespace() {
    // A start page that 302s to the provider with the app's redirect_uri: the callback names no namespace.
    assertEquals("redirect-not-owned", AstryxAuthSessionModule.ownershipProblem(null, project, stateful = true))
    assertNull(AstryxAuthSessionModule.ownershipProblem(null, "app", stateful = true))
    assertNull(AstryxAuthSessionModule.ownershipProblem(null, project, stateful = false))
    assertNull(AstryxAuthSessionModule.ownershipProblem(project, project, stateful = true))
    assertEquals("wrong-project", AstryxAuthSessionModule.ownershipProblem("app", project, stateful = true))
    // A listed host passed at start: its callback is the flight's (the state round-trip still binds it).
    assertNull(AstryxAuthSessionModule.ownershipProblem(null, project, stateful = true, allowedHost = "__sso__", callbackHost = "__sso__"))
    assertEquals("redirect-not-owned", AstryxAuthSessionModule.ownershipProblem(null, project, stateful = true, allowedHost = "__sso__", callbackHost = "cert"))
  }

  @Test
  fun aListedCallbackHostNeedsItsAuthorizeEndpointAndAClientOfTheProjectsOwn() {
    val entry = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("https://login.example.com/auth/sso/"), "app_id", listOf("111", "222"))
    fun condition(url: String) = AstryxAuthSessionModule.projectHostCondition(entry, url)
    // (iii) the project's own client on the exact endpoint; the host folds; a default port; a deeper path.
    assertNull(condition("https://login.example.com/auth/sso/?app_id=999&callback_state=s"))
    assertNull(condition("https://LOGIN.Example.com/auth/sso/?app_id=999"))
    assertNull(condition("https://login.example.com:443/auth/sso/step?app_id=999"))
    // (3m) accepted: an encoded name that decodes to the parameter itself; near names; an encoded ; in another value.
    for (query in listOf("?app%5Fid=999", "?app_id=999&appid=222", "?app_id=999&app_id_x=222", "?app_id=999&other=a%3Bb")) assertNull(query, condition("https://login.example.com/auth/sso/$query"))
    // A double-encoded dot segment stays literal after the one unreserved decode, as a single-decoding server reads it.
    assertNull(condition("https://login.example.com/auth/sso/%252e%252e/x?app_id=999"))
    // A provider whose client ids are strings: the entry's clientShape, matched whole.
    val named = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("https://login.example.com/auth/sso/"), "app_id", listOf("app-client"), "[a-z][a-z0-9-]*")
    assertNull(AstryxAuthSessionModule.projectHostCondition(named, "https://login.example.com/auth/sso/?app_id=project-client"))
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(named, "https://login.example.com/auth/sso/?app_id=App-Client"))
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(named, "https://login.example.com/auth/sso/?app_id=app-client"))
    // A shape that does not compile on its own (an unbalanced group escaping the anchors) admits nothing.
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(named.copy(clientShape = "222)|(.*", ownClientIds = listOf("222")), "https://login.example.com/auth/sso/?app_id=222x"))
    val refused =
        listOf(
            "https://login.example.com/auth/sso/?app_id=222", // (i) the app's own client
            "https://project.example/go?app_id=999", // (ii) a project page that redirects there
            "https://login.example.com/auth/sso-evil/?app_id=999", // not on a segment boundary
            "https://0x7f000001/auth/sso/?app_id=999", // a numeric last label (WHATWG reads it as IPv4)
            "https://login.example.1/auth/sso/?app_id=999",
            "https://127.0.0.01/auth/sso/?app_id=999", // a dotted quad that is not canonical
            "https://login.example.com/auth/sso/../l.php?u=x&app_id=999", // (vi) dot segments, raw
            "https://login.example.com/auth/sso/%2e%2e/l.php?app_id=999", // … and encoded
            "https://login.example.com/auth/sso/%2E./l.php?app_id=999",
            "https://login.example.com/auth/sso/./x?app_id=999",
            "https://login.example.com/auth/sso//x?app_id=999", // an empty segment
            "https://login.example.com/auth/sso/%2fx?app_id=999", // an encoded slash
            "https://login.example.com/auth/sso/%5cx?app_id=999", // an encoded backslash
            "https://login.example.com/auth/sso/?app_id=999&app_id=222", // (vii) the client twice
            "https://login.example.com/auth/sso/?app_id=999&app%5Fid=222", // … with an encoded name
            "https://login.example.com/auth/sso/?app_id=999;app_id=222", // not a plain identifier
            "https://login.example.com/auth/sso/?App_Id=999", // the name is byte-exact: absent
            "https://login.example.com/auth/sso/?app_id=999&app.id=222", // (3m)/(3n): names a server may read as app_id, a raw ;
            "https://login.example.com/auth/sso/?app_id=999&app+id=222",
            "https://login.example.com/auth/sso/?app_id=999&app%20id=222",
            "https://login.example.com/auth/sso/?app_id=999&app[id=222",
            "https://login.example.com/auth/sso/?app_id=999&app%5Bid=222",
            "https://login.example.com/auth/sso/?app_id=999&%20app_id=222",
            "https://login.example.com/auth/sso/?app_id=999&+app_id=222",
            "https://login.example.com/auth/sso/?app_id=999&%20app[id=222",
            "https://login.example.com/auth/sso/?app_id=999&+app[id=222",
            "https://login.example.com/auth/sso/?app_id=999&app_id[]=222",
            "https://login.example.com/auth/sso/?app_id=999&app_id[0]=222",
            "https://login.example.com/auth/sso/?app_id=999&app_id[x][y]=222",
            "https://login.example.com/auth/sso/?app_id=999&App_Id=222",
            "https://login.example.com/auth/sso/?app_id=999&app_id%00=222",
            "https://login.example.com/auth/sso/?app_id=999&foo=x;app_id=222",
            "https://login.example.com/auth/sso/?app_id=999#app.id=222",
            "https://login.example.com/auth/sso/?app.id=999",
            "https://login.example.com/auth/sso/?app_id=0222", // the app's id, not canonical (a lenient server reads 222)
            "https://login.example.com/auth/sso/?app_id=222.0",
            "https://login.example.com/auth/sso/?app_id=222x",
            "https://login.example.com/auth/sso/?app_id=00",
            "https://login.example.com/auth/sso/?request_uri=urn:x", // (v) no client (PAR, JAR)
            "https://login.example.com/auth/sso/?x=1#app_id=999", // only in the fragment
            "https://login.example.com/auth/sso/?app_id=999#app_id=222", // … or also there
            "https://login.example.com@evil.example/auth/sso/?app_id=999", // user info
            "https://login.example.com./auth/sso/?app_id=999", // a trailing dot
            "https://login.example.com:0443/auth/sso/?app_id=999", // a non-canonical port
            "https://login.example.com:443a/auth/sso/?app_id=999",
            "https://login.example.com:8443/auth/sso/?app_id=999", // another port
            "http://login.example.com/auth/sso/?app_id=999", // plain http
            "https://login.example.com/auth/sso/ ?app_id=999", // whitespace
            "https://login.example.com\\acct/sso/?app_id=999", // a backslash
            "https://lögin.example.com/auth/sso/?app_id=999", // not ASCII
        )
    for (url in refused) org.junit.Assert.assertNotNull(url, condition(url))
    // Plain http only to this device (a local stand-in), and then only that origin.
    val local = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("http://localhost:8132/auth/mobile/sso/redirect/"), "app_id", listOf("111"))
    assertNull(AstryxAuthSessionModule.projectHostCondition(local, "http://localhost:8132/auth/mobile/sso/redirect/?app_id=999"))
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(local, "http://localhost:8133/auth/mobile/sso/redirect/?app_id=999"))
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(local.copy(authorize = listOf("http://sso.example.com/start")), "http://sso.example.com/start?app_id=999"))
    // An incomplete entry admits nothing.
    org.junit.Assert.assertNotNull(AstryxAuthSessionModule.projectHostCondition(entry.copy(ownClientIds = emptyList()), "https://login.example.com/auth/sso/?app_id=999"))
  }
}
