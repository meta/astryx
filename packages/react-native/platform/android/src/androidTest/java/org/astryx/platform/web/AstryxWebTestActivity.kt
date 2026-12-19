// Copyright (c) Meta Platforms, Inc. and affiliates.

// The instrumentation tests' host activity: a full-screen FrameLayout a test puts a WebView into. Test APK only.
package org.astryx.platform.web

import android.os.Bundle
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity

// An activity the manifest instantiates must be public; internal-by-intent (the test APK's own component, no host API).
public class AstryxWebTestActivity : AppCompatActivity() {
  internal lateinit var root: FrameLayout

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    root = FrameLayout(this)
    setContentView(root)
  }
}
