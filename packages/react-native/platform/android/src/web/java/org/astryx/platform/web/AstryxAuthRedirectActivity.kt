// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The landing activity for web sign-in redirects (AstryxAuthSessionModule): it takes the
// `callbackScheme://…` URL the browser opens, hands it to the open session, then brings the app's launch activity back
// to the front (CLEAR_TOP closes the Custom Tab above it) and finishes. Declared by this package with no intent filter;
// the app adds one for its own scheme (README "Web sign-in").
package org.astryx.platform.web

import android.app.Activity
import android.content.Intent
import android.os.Bundle
import android.util.Log

/** Public: a manifest component (an Activity the system instantiates by name). */
public class AstryxAuthRedirectActivity : Activity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    val uri = intent?.data
    val session = AstryxAuthSessionModule.active
    if (uri != null) session?.deliver(uri)
    // One line per landing, with no part of the URL (it carries the authorization code): that the callback reached the
    // web capability, and whether a sign-in was open to take it.
    Log.i("AstryxPlatform", "sign-in callback landed in the web capability (open session: ${session != null})")
    packageManager.getLaunchIntentForPackage(packageName)?.let { launch ->
      launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      startActivity(launch)
    }
    finish()
  }
}
