// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxVideoView (stage 2): renders an AstryxAudio player (opened with `video`) in
// Media3's PlayerView with no controller (the library draws the controls) and offers picture in picture.
// Spec: src/specs/AstryxVideoViewNativeComponent.ts.
//
// - The view owns no player: `playerId` names one in AstryxAudioModule's registry; the view re-reads it whenever a
//   player opens or closes. PlayerView.setPlayer moves the picture, so a second view (the library's fullscreen) takes it
//   and this one shows black until it is attached again. The lookup is per host (AstryxRuntime): the view attaches only
//   a player its own runtime opened, so a namespaced runtime's view naming the app's player id shows nothing, and the
//   process-wide view table below is keyed by host and id.
// - Picture in picture: Android's is an activity's (the whole window shrinks), so `startPictureInPicture` starts
//   AstryxPictureInPictureActivity — its own task, one PlayerView — which takes the player from this view, enters picture
//   in picture at the video's aspect ratio with this view's bounds as the source rectangle, and hands the player back
//   when the window closes or is expanded. The app's own activity is left alone. `startsPictureInPictureAutomatically`
//   is not offered on Android (auto-enter belongs to the activity the person leaves, which is the app's own; React Native
//   forwards no onUserLeaveHint to a module): the feature `media.autoPictureInPicture` is false (AstryxPlatformInfo), the
//   prop is ignored and logged once, and `startPictureInPicture()` is the way in.
// - `controls: system`: Media3's controller with its captions button and settings menu (speed, audio, captions), no
//   previous/next (one item); in a small view Media3 shows its minimal layout (play, time bar, fullscreen), the full
//   set once the view is wide enough (fullscreen, landscape). Its fullscreen button asks the app (onFullscreenRequest,
//   presses only) and shows "exit" on the view that is the app's fullscreen one (`isFullscreen`);
//   `requiresLinearPlayback` hides fast forward and rewind and locks the time bar.
package org.astryx.platform.media

import android.content.pm.PackageManager
import android.graphics.Color
import android.graphics.Rect
import android.os.Build
import android.util.Log
import android.widget.FrameLayout
import androidx.annotation.OptIn
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.common.util.UnstableApi
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import org.astryx.platform.AstryxRuntime
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import org.astryx.platform.seam.AstryxVideoViewEvents
import org.astryx.platform.seam.AstryxVideoViewHost
import org.astryx.platform.seam.AstryxVideoViewSeamControls
import org.astryx.platform.seam.AstryxVideoViewSeamResizeMode

/** Public: the view `AstryxVideoViewManager` creates; its type is in that manager's public signature (React Native's component contract, not a host API). */
@OptIn(UnstableApi::class)
public class AstryxVideoView(private val reactContext: ThemedReactContext) : FrameLayout(reactContext) {
  internal val playerView =
      PlayerView(reactContext).apply {
        useController = false
        setShutterBackgroundColor(Color.BLACK)
        resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
        setShowSubtitleButton(true)
        setShowNextButton(false)
        setShowPreviousButton(false)
        // Media3 also calls this when setFullscreenButtonState changes the state: only a press reaches the app.
        setFullscreenButtonClickListener { isFullscreen -> if (!applyingFullscreen) host.eventSink?.onFullscreenRequest(isFullscreen) }
      }
  private var playerId = ""
  private var applyingFullscreen = false
  private var allowsPictureInPicture = true
  private var pipActive = false
  private var sentWidth = 0
  private var sentHeight = 0
  private val watcher: (String) -> Unit = { id -> if (id == playerId) attach() }
  private val sizeListener =
      object : Player.Listener {
        override fun onVideoSizeChanged(videoSize: VideoSize) = emitVideoSize(videoSize)
      }
  private var listenedPlayer: Player? = null

  init {
    setBackgroundColor(Color.BLACK)
    addView(playerView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT))
  }

  // React Native lays children out itself: a native child that asks for layout is measured and placed here.
  private val measureAndLayout = Runnable {
    measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    layout(left, top, right, bottom)
  }

  override fun requestLayout() {
    super.requestLayout()
    post(measureAndLayout)
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    AstryxAudioWork.watch(watcher)
    attach()
  }

  override fun onDetachedFromWindow() {
    AstryxAudioWork.unwatch(watcher)
    detachPlayer()
    super.onDetachedFromWindow()
  }

  /**
   * The engine-neutral seam (org.astryx.platform.seam): every prop is a typed member that runs this view's setter, the
   * commands open and close picture in picture; the view sends its events to `eventSink`.
   */
  internal val host: AstryxVideoViewHost =
      object : AstryxVideoViewHost {
        override var playerId: String? = null
          set(value) {
            field = value
            this@AstryxVideoView.setPlayerId(value)
          }

        override var resizeMode: AstryxVideoViewSeamResizeMode = AstryxVideoViewSeamResizeMode.CONTAIN
          set(value) {
            field = value
            this@AstryxVideoView.setResizeMode(value.wire)
          }

        override var controls: AstryxVideoViewSeamControls = AstryxVideoViewSeamControls.NONE
          set(value) {
            field = value
            this@AstryxVideoView.setControls(value.wire)
          }

        override var allowsPictureInPicture: Boolean = false
          set(value) {
            field = value
            this@AstryxVideoView.setAllowsPictureInPicture(value)
          }

        override var startsPictureInPictureAutomatically: Boolean = false
          set(value) {
            field = value
            this@AstryxVideoView.setStartsPictureInPictureAutomatically(value)
          }

        override var requiresLinearPlayback: Boolean = false
          set(value) {
            field = value
            this@AstryxVideoView.setRequiresLinearPlayback(value)
          }

        override var isFullscreen: Boolean = false
          set(value) {
            field = value
            applyingFullscreen = true
            try {
              playerView.setFullscreenButtonState(value)
            } finally {
              applyingFullscreen = false
            }
          }

        override var eventSink: AstryxVideoViewEvents? = null

        override fun startPictureInPicture() = this@AstryxVideoView.startPictureInPicture()

        override fun stopPictureInPicture() = this@AstryxVideoView.stopPictureInPicture()
      }

  /** The events sink React Native's manager installs: each event becomes the component's direct event. */
  internal inner class ReactEvents : AstryxVideoViewEvents {
    override fun onPictureInPictureChange(supported: Boolean, active: Boolean, possible: Boolean) =
        emit("topPictureInPictureChange", Arguments.createMap().apply {
          putBoolean("supported", supported)
          putBoolean("active", active)
          putBoolean("possible", possible)
        })

    override fun onFullscreenRequest(isFullscreen: Boolean) =
        emit("topFullscreenRequest", Arguments.createMap().apply { putBoolean("isFullscreen", isFullscreen) })

    override fun onVideoSize(width: Double, height: Double) =
        emit("topVideoSize", Arguments.createMap().apply {
          putDouble("width", width)
          putDouble("height", height)
        })
  }

  internal fun setPlayerId(value: String?) {
    playerId = value ?: ""
    if (isAttachedToWindow) attach()
  }

  /** `system`: Media3's own playback controller over the picture; `none`: the bare picture. */
  internal fun setControls(value: String?) {
    playerView.useController = value == "system"
  }

  /** No seeking or skipping from the system controls: fast forward and rewind hidden, the time bar locked. */
  internal fun setRequiresLinearPlayback(value: Boolean) {
    playerView.setShowFastForwardButton(!value)
    playerView.setShowRewindButton(!value)
    playerView.findViewById<android.view.View>(androidx.media3.ui.R.id.exo_progress)?.isEnabled = !value
  }

  internal fun setResizeMode(value: String?) {
    playerView.resizeMode = if (value == "cover") AspectRatioFrameLayout.RESIZE_MODE_ZOOM else AspectRatioFrameLayout.RESIZE_MODE_FIT
  }

  internal fun setAllowsPictureInPicture(value: Boolean) {
    allowsPictureInPicture = value
    emitPictureInPicture()
  }

  /** Ignored on Android (see the header; `media.autoPictureInPicture` is false); said once in the log, not silently. */
  internal fun setStartsPictureInPictureAutomatically(value: Boolean) {
    if (!value || warnedAutoEnter) return
    warnedAutoEnter = true
    Log.i(TAG, "startsPictureInPictureAutomatically is not offered on Android (feature media.autoPictureInPicture is false): auto-enter belongs to the app's own activity; startPictureInPicture() opens the window")
  }

  internal fun startPictureInPicture() {
    val player = listenedPlayer ?: return
    if (!pictureInPictureSupported() || pipActive) return
    val size = player.videoSize
    val bounds = Rect()
    // Set before the window's activity starts: starting it pauses the app's activity, and the audio module must not
    // pause this player for that (onHostPause).
    pictureInPicturePlayers.add(playerId)
    AstryxPictureInPictureActivity.start(
        reactContext,
        playerId,
        (size.width * size.pixelWidthHeightRatio).toInt(),
        size.height,
        if (getGlobalVisibleRect(bounds)) bounds else null)
  }

  internal fun stopPictureInPicture() {
    // Android has no call to leave picture in picture: the person expands or closes the window.
  }

  /** This view's row in the process-wide view table: its host and the player id (main thread). */
  private val viewKey: VideoViewKey
    get() = VideoViewKey(AstryxRuntime.hostOf(reactContext), playerId)

  private fun attach() {
    // Only a player this view's own runtime opened (AstryxAudioModule.playerFor with the runtime): never another host's.
    val player = AstryxAudioModule.playerFor(playerId, reactContext)
    if (player != null) views[viewKey] = this
    if (pipActive) return // the picture-in-picture window holds the player; it hands it back when it closes
    if (playerView.player !== player) {
      detachPlayer()
      playerView.player = player
      player?.addListener(sizeListener)
      listenedPlayer = player
      sentWidth = 0
      sentHeight = 0
      player?.videoSize?.let { emitVideoSize(it) }
    }
    emitPictureInPicture()
  }

  private fun detachPlayer() {
    val key = viewKey
    if (views[key] === this) views.remove(key)
    listenedPlayer?.removeListener(sizeListener)
    listenedPlayer = null
    playerView.player = null
  }

  private fun pictureInPictureSupported(): Boolean =
      allowsPictureInPicture && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
          reactContext.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)

  private fun emitPictureInPicture() {
    val supported = pictureInPictureSupported()
    host.eventSink?.onPictureInPictureChange(supported, pipActive, supported && listenedPlayer != null && !pipActive)
  }

  private fun emitVideoSize(size: VideoSize) {
    if (size.width <= 0 || size.height <= 0 || (size.width == sentWidth && size.height == sentHeight)) return
    sentWidth = size.width
    sentHeight = size.height
    host.eventSink?.onVideoSize((size.width * size.pixelWidthHeightRatio).toDouble(), size.height.toDouble())
  }

  private fun emit(name: String, data: WritableMap) {
    val dispatcher = UIManagerHelper.getEventDispatcher(reactContext) ?: return
    dispatcher.dispatchEvent(VideoEvent(UIManagerHelper.getSurfaceId(this), id, name, data))
  }

  internal companion object {
    private const val TAG = "AstryxVideoView"

    /** Once per process: the auto-enter prop was set on a platform that does not offer it. */
    private var warnedAutoEnter = false

    /**
     * The view showing each player inline (main thread): where the picture-in-picture window takes it from. Keyed by
     * host and id (VideoViewKey): two runtimes' views naming one id never share a row; the player's owning runtime
     * decides which row a process-wide caller (the picture-in-picture window) reaches.
     */
    private val views = mutableMapOf<VideoViewKey, AstryxVideoView>()

    /** The inline view of player `id` in the runtime that owns it, or null. Main thread. */
    private fun viewOf(id: String): AstryxVideoView? = AstryxAudioModule.hostOf(id)?.let { views[VideoViewKey(it, id)] }

    /** The picture-in-picture window takes player `id` into `target`. Main thread. */
    internal fun moveTo(id: String, target: PlayerView) {
      val player = AstryxAudioWork.playerFor(id) ?: return
      val view = viewOf(id)
      if (view != null) {
        view.pipActive = true
        PlayerView.switchTargetView(player, view.playerView, target)
      } else {
        target.player = player
      }
    }

    /** It hands the player back to the inline view (if it is still there). Main thread. */
    internal fun moveBack(id: String, from: PlayerView) {
      val player = from.player ?: return
      val view = viewOf(id)
      if (view != null && view.listenedPlayer === player) {
        PlayerView.switchTargetView(player, from, view.playerView)
      } else {
        from.player = null
      }
    }

    /** The players a picture-in-picture window shows or is opening for (main thread). */
    private val pictureInPicturePlayers = mutableSetOf<String>()

    /** Picture in picture shows (or is opening for) player `id`: leaving the app must not pause it. */
    fun isInPictureInPicture(id: String): Boolean = id in pictureInPicturePlayers

    internal fun pictureInPictureChanged(id: String, active: Boolean) {
      if (active) pictureInPicturePlayers.add(id) else pictureInPicturePlayers.remove(id)
      val view = viewOf(id) ?: return
      view.pipActive = active
      view.emitPictureInPicture()
    }
  }
}

internal class VideoEvent(surfaceId: Int, viewId: Int, private val name: String, private val data: WritableMap) :
    Event<VideoEvent>(surfaceId, viewId) {
  override fun getEventName(): String = name

  override fun getEventData(): WritableMap = data
}

/**
 * One row of the process-wide video view table: the host whose runtime owns the player (AstryxRuntime.hostOf; identity,
 * one context object per host) and the player id. Two hosts' views naming one id are two rows. JVM-tested.
 */
internal class VideoViewKey(val host: ReactContext, val id: String) {
  override fun equals(other: Any?): Boolean = other is VideoViewKey && other.host === host && other.id == id

  override fun hashCode(): Int = 31 * System.identityHashCode(host) + id.hashCode()
}
