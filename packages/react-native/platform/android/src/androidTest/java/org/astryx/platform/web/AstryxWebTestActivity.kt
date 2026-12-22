// Copyright (c) Meta Platforms, Inc. and affiliates.

// The instrumentation tests' host activity: a full-screen FrameLayout a test puts a WebView into, and optional key hooks
// that stand for an activity's own onKeyDown / onKeyUp. Test APK only.
package org.astryx.platform.web

import android.os.Bundle
import android.view.KeyEvent
import android.widget.FrameLayout
import androidx.appcompat.app.AppCompatActivity

// An activity the manifest instantiates must be public; internal-by-intent (the test APK's own component, no host API).
public class AstryxWebTestActivity : AppCompatActivity() {
  internal lateinit var root: FrameLayout

  /** When set, the activity's own key handling: true takes the key (no hook: the activity's default). */
  internal var onKeyDownHook: ((Int, KeyEvent) -> Boolean)? = null
  internal var onKeyUpHook: ((Int, KeyEvent) -> Boolean)? = null

  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean = onKeyDownHook?.invoke(keyCode, event) ?: super.onKeyDown(keyCode, event)

  override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean = onKeyUpHook?.invoke(keyCode, event) ?: super.onKeyUp(keyCode, event)

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    root = FrameLayout(this)
    setContentView(root)
  }
}
