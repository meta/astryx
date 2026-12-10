// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM vectors of the client a Preview sign-in grant remembers or matches (policy draft 11 §5): read as
// projectHostCondition reads it, canonical or ambiguous.
package org.astryx.platform.web

import org.astryx.platform.web.AstryxAuthSessionModule.SignInClient
import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxSignInClientTest {
  private val entry = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("https://login.example.com/auth/sso/"), "app_id", listOf("111"))
  private val named = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("https://login.example.com/auth/sso/"), "app_id", listOf("app-client"), "[a-z][a-z0-9-]*")

  private fun read(e: AstryxAuthSessionModule.ProjectHost?, url: String) = AstryxAuthSessionModule.canonicalClient(e, url)

  @Test
  fun theListedHostsParameterAndShape() {
    assertEquals(SignInClient.Named("7"), read(entry, "https://login.example.com/auth/sso/start?app_id=7&state=0123456789abcdef"))
    assertEquals(SignInClient.Named("p-7"), read(named, "https://login.example.com/auth/sso/start?app_id=p-7"))
    // Not canonical, twice, colliding, in the fragment, a raw `;`: ambiguous.
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?app_id=07"))
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?app_id=7&app_id=8"))
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?app_id=7&app.id=8"))
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?state=x#app_id=7"))
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?app_id=7;x=1"))
    assertEquals(SignInClient.Ambiguous, read(named, "https://login.example.com/auth/sso/start?app_id=%41+b"))
    // None: the stateless certificate flight's signed URL names no client.
    assertEquals(SignInClient.None, read(entry, "https://login.example.com/auth/sso/cert?sig=abc"))
  }

  @Test
  fun withoutAListedHostClientIdThenAppIdNumeric() {
    assertEquals(SignInClient.Named("42"), read(null, "https://id.example/authorize?client_id=42&app_id=7"))
    assertEquals(SignInClient.Named("7"), read(null, "https://id.example/authorize?app_id=7"))
    assertEquals(SignInClient.Ambiguous, read(null, "https://id.example/authorize?client_id=abc.apps"))
    assertEquals(SignInClient.None, read(null, "https://id.example/authorize?scope=x"))
  }

  @Test
  fun anEmptyClientValueIsAmbiguous() {
    // Parity with iOS: `client_id=` names a client parameter with no value.
    assertEquals(SignInClient.Ambiguous, read(null, "https://id.example/authorize?client_id=&state=0123456789abcdef"))
    assertEquals(SignInClient.Ambiguous, read(entry, "https://login.example.com/auth/sso/start?app_id="))
    // E1's iOS list (word for word): an empty value is ambiguous; ASCII case still collides.
    assertEquals(SignInClient.Ambiguous, read(null, "https://idp.example/a?client_id="))
    assertEquals(SignInClient.Ambiguous, read(null, "https://idp.example/a?app_id=&client_id=5"))
    assertEquals(SignInClient.Ambiguous, read(null, "https://idp.example/a?app_id=123&APP_ID=9"))
    // Every candidate is read: one present but not canonical makes the reading ambiguous; both canonical, the first wins.
    assertEquals(SignInClient.Ambiguous, read(null, "https://idp.example/oauth?client_id=456&app_id=zzz"))
    assertEquals(SignInClient.Named("456"), read(null, "https://idp.example/oauth?client_id=456&app_id=789"))
  }

  @Test
  fun theGrantOriginComesFromTheStrictReaderSoNoTwoOriginsShareOne() {
    // Characters java.net.URI refuses (`|`, `{`, `}`, `^`, `"`, `<`, `>`) never collapse two origins into one key.
    fun origin(url: String) =
        AstryxAuthSessionModule.readStrict(url)?.let { org.astryx.platform.AstryxCapabilityGate.signInGrantOrigin(it.scheme, it.host, it.port) }
    val good = origin("https://good.example/x?client_id=123&a=b|c")
    val evil = origin("https://evil.example/y?client_id=123&a={b}")
    assertEquals("https://good.example", good)
    assertEquals("https://evil.example", evil)
    assertEquals("https://evil.example", origin("https://evil.example/cert?sig=x|y^z<a>\"q\""))
    assertEquals("https://good.example", origin("https://GOOD.example:443/z?x=`"))
    // A destination the strict reader refuses (a space, a backslash, userinfo) has no origin: no grant either way.
    assertEquals(null, origin("https://good.example/x?a=b c"))
    assertEquals(null, origin("https://user@good.example/x"))
  }
}

