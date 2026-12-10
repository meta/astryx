// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM vectors for the stateful sign-in and ASCII case rules of AstryxAuthSessionModule. They assume two pure functions in
// the module's companion, mirroring iOS's start checks:
//   stateProblem(namespace: String, stateless: Boolean, state: String?, authTab: Boolean): String?
//     — "missing-state" for a project's stateful flight without a state of at least 16 characters, and for the app's
//       stateful flight without a state unless the Auth Tab delivers the callback; null otherwise;
//   acceptsCallback(named: String?, namespace: String, stateful: Boolean, nonce: ByteArray?, …): Boolean (or the
//       existing ownershipProblem with `stateful` taken from the request, never from `nonce != null`).
// Rename to whatever the fix names them; the vectors are the review's.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class AstryxAuthStateRuleTest {
  private val project = "preview-0123456789abcdef"

  @Test
  fun aProjectsStatefulSignInNeedsAStateOfSixteen() {
    assertEquals("missing-state", AstryxAuthSessionModule.stateProblem(project, stateless = false, state = null, authTab = true))
    assertEquals("missing-state", AstryxAuthSessionModule.stateProblem(project, stateless = false, state = "a".repeat(15), authTab = true))
    assertNull(AstryxAuthSessionModule.stateProblem(project, stateless = false, state = "a".repeat(16), authTab = false))
    // A stateless flight has its own rules (Auth Tab + listed host), not this one.
    assertNull(AstryxAuthSessionModule.stateProblem(project, stateless = true, state = null, authTab = true))
  }

  @Test
  fun theAppWithoutAStateOnlyThroughTheAuthTab() {
    assertEquals("missing-state", AstryxAuthSessionModule.stateProblem("app", stateless = false, state = null, authTab = false))
    assertNull(AstryxAuthSessionModule.stateProblem("app", stateless = false, state = null, authTab = true))
    assertNull(AstryxAuthSessionModule.stateProblem("app", stateless = false, state = "s", authTab = false))
  }

  @Test
  fun aStatefulFlightsCallbackNamingNoNamespaceIsNotHandedOverWithoutANonce() {
    // `stateful` comes from the request: a project flight that declared no `stateless` is stateful even with no nonce.
    assertEquals("redirect-not-owned", AstryxAuthSessionModule.ownershipProblem(null, project, stateful = true))
  }

  @Test
  fun nameCollisionFoldsAsciiOnly() {
    // P2-10 (parity with iOS caseInsensitiveCompare:): `ı` (U+0131) is not `i`, so app_ıd is another name, not a collision.
    assertEquals(false, AstryxAuthSessionModule.nameCollides("app_\u0131d", "app_id"))
    assertEquals(true, AstryxAuthSessionModule.nameCollides("App_Id", "app_id"))
    // E1's iOS list: the host condition accepts app_ıd beside app_id; the canonical client reads 123.
    val iosEntry = AstryxAuthSessionModule.ProjectHost("__sso__", listOf("https://login.example.com/auth/sso/"), "app_id", listOf("111", "222"))
    assertNull(AstryxAuthSessionModule.projectHostCondition(iosEntry, "https://login.example.com/auth/sso/?app_id=999&app_%C4%B1d=222"))
    assertEquals(AstryxAuthSessionModule.SignInClient.Named("123"), AstryxAuthSessionModule.canonicalClient(null, "https://idp.example/a?app_id=123&app_%C4%B1d=9"))
  }
}
