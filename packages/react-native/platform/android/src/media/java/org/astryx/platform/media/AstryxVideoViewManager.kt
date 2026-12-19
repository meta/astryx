// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Fabric view manager for AstryxVideoView (Media3 PlayerView, stage 2). Props and
// commands reach the view through the codegen delegate (AstryxVideoViewManagerDelegate from
// src/specs/AstryxVideoViewNativeComponent.ts).
package org.astryx.platform.media

import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxVideoViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxVideoViewManagerInterface
import org.astryx.platform.seam.AstryxVideoViewSeamControls
import org.astryx.platform.seam.AstryxVideoViewSeamResizeMode

/** Public: the view manager of the native component `AstryxVideoView`, created by name through the package; its contract is the component spec. */
@OptIn(UnstableApi::class)
@ReactModule(name = AstryxVideoViewManager.NAME)
public class AstryxVideoViewManager : SimpleViewManager<AstryxVideoView>(), AstryxVideoViewManagerInterface<AstryxVideoView> {
  private val delegate: ViewManagerDelegate<AstryxVideoView> = AstryxVideoViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxVideoView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxVideoView =
      AstryxVideoView(context).also { it.host.eventSink = it.ReactEvents() }

  override fun setPlayerId(view: AstryxVideoView, value: String?) {
    view.host.playerId = value
  }

  override fun setResizeMode(view: AstryxVideoView, value: String?) {
    view.host.resizeMode = AstryxVideoViewSeamResizeMode.fromWire(value)
  }

  override fun setControls(view: AstryxVideoView, value: String?) {
    view.host.controls = AstryxVideoViewSeamControls.fromWire(value)
  }

  override fun setAllowsPictureInPicture(view: AstryxVideoView, value: Boolean) {
    view.host.allowsPictureInPicture = value
  }

  override fun setStartsPictureInPictureAutomatically(view: AstryxVideoView, value: Boolean) {
    view.host.startsPictureInPictureAutomatically = value
  }

  override fun setRequiresLinearPlayback(view: AstryxVideoView, value: Boolean) {
    view.host.requiresLinearPlayback = value
  }

  override fun setIsFullscreen(view: AstryxVideoView, value: Boolean) {
    view.host.isFullscreen = value
  }

  override fun startPictureInPicture(view: AstryxVideoView): Unit = view.host.startPictureInPicture()

  override fun stopPictureInPicture(view: AstryxVideoView): Unit = view.host.stopPictureInPicture()

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> =
      mutableMapOf(
          "topPictureInPictureChange" to mapOf("registrationName" to "onPictureInPictureChange"),
          "topVideoSize" to mapOf("registrationName" to "onVideoSize"),
          "topFullscreenRequest" to mapOf("registrationName" to "onFullscreenRequest"),
      )

  internal companion object {
    const val NAME = "AstryxVideoView"
  }
}
