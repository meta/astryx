// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The picture-in-picture window for AstryxVideoView on Android (stage 2).
//
// Android's picture in picture is an activity's: the whole activity window shrinks into the floating window. The app's
// own activity holds its whole interface, so the video view starts this small activity instead: its own task
// (taskAffinity ""), a black window holding one PlayerView. It takes the AstryxAudio player from the inline view
// (PlayerView.switchTargetView), enters picture in picture at the video's aspect ratio with the inline view's bounds
// as the source rectangle, and finishes when the window closes (pausing the player) or the person expands it (bringing
// the app's own task forward); on finishing it hands the player back to the inline view. Declared in the package's
// AndroidManifest.xml. Adding a full-window view to the app's own activity during the transition was tried first and
// crashed FrameLayout's measure pass (emulator, API 36).
package org.astryx.platform.media

import android.app.PictureInPictureParams
import android.content.Context
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.os.Bundle
import android.util.Rational
import androidx.activity.ComponentActivity
import androidx.annotation.OptIn
import androidx.core.content.IntentCompat
import androidx.lifecycle.Lifecycle
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView

/** Public: a manifest component (an Activity the system instantiates by name). */
@OptIn(UnstableApi::class)
public class AstryxPictureInPictureActivity : ComponentActivity() {
  private var playerId = ""
  private var playerView: PlayerView? = null
  private var entered = false

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    playerId = intent.getStringExtra(EXTRA_PLAYER_ID) ?: ""
    val player = AstryxAudioWork.playerFor(playerId)
    if (player == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      finish()
      return
    }
    val view =
        PlayerView(this).apply {
          useController = false
          setShutterBackgroundColor(Color.BLACK)
          setBackgroundColor(Color.BLACK)
          resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
        }
    setContentView(view)
    playerView = view
    AstryxVideoView.moveTo(playerId, view)
    val builder = PictureInPictureParams.Builder()
    val width = intent.getIntExtra(EXTRA_WIDTH, 0)
    val height = intent.getIntExtra(EXTRA_HEIGHT, 0)
    if (width > 0 && height > 0) {
      // Android caps the ratio between 1:2.39 and 2.39:1.
      val ratio = (width.toFloat() / height).coerceIn(0.42f, 2.39f)
      builder.setAspectRatio(Rational((ratio * 1000).toInt(), 1000))
    }
    IntentCompat.getParcelableExtra(intent, EXTRA_SOURCE, Rect::class.java)?.let { builder.setSourceRectHint(it) }
    try {
      entered = enterPictureInPictureMode(builder.build())
    } catch (_: IllegalStateException) {
      entered = false
    }
    if (!entered) finish() else AstryxVideoView.pictureInPictureChanged(playerId, true)
  }

  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean, newConfig: Configuration) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
    if (isInPictureInPictureMode) return
    if (lifecycle.currentState == Lifecycle.State.CREATED) {
      // Closed with the window's × (the activity is already stopped): playback stops, as Android's guidance asks.
      AstryxAudioWork.playerFor(playerId)?.pause()
    } else {
      // Expanded: this task would fill the screen; bring the app's own task forward instead (as its launcher icon would).
      packageManager.getLaunchIntentForPackage(packageName)?.let {
        startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION))
      }
    }
    finish()
  }

  override fun onStop() {
    super.onStop()
    // The window's × stops the activity without a mode change on some versions.
    if (isInPictureInPictureMode) return
    if (!isFinishing) finish()
  }

  override fun onDestroy() {
    playerView?.let { AstryxVideoView.moveBack(playerId, it) }
    playerView = null
    AstryxVideoView.pictureInPictureChanged(playerId, false)
    super.onDestroy()
  }

  internal companion object {
    private const val EXTRA_PLAYER_ID = "playerId"
    private const val EXTRA_WIDTH = "width"
    private const val EXTRA_HEIGHT = "height"
    private const val EXTRA_SOURCE = "source"

    fun start(context: Context, playerId: String, width: Int, height: Int, source: Rect?) {
      val intent =
          Intent(context, AstryxPictureInPictureActivity::class.java)
              .putExtra(EXTRA_PLAYER_ID, playerId)
              .putExtra(EXTRA_WIDTH, width)
              .putExtra(EXTRA_HEIGHT, height)
              .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_NO_ANIMATION)
      if (source != null) intent.putExtra(EXTRA_SOURCE, source)
      context.startActivity(intent)
    }
  }
}
