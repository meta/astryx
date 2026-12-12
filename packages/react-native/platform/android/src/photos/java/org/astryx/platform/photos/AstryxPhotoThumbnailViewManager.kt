// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The view manager of AstryxPhotoThumbnailView: its props and direct events.
package org.astryx.platform.photos

import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp

/** Public: the view manager of the native component `AstryxPhotoThumbnailView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxPhotoThumbnailViewManager.NAME)
public class AstryxPhotoThumbnailViewManager : SimpleViewManager<AstryxPhotoThumbnailView>() {
  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): AstryxPhotoThumbnailView = AstryxPhotoThumbnailView(context)

  override fun onAfterUpdateTransaction(view: AstryxPhotoThumbnailView) {
    super.onAfterUpdateTransaction(view)
    view.afterProps()
  }

  override fun onDropViewInstance(view: AstryxPhotoThumbnailView) {
    super.onDropViewInstance(view)
    view.release()
  }

  @ReactProp(name = "assetId")
  public fun setAssetId(view: AstryxPhotoThumbnailView, value: String?) {
    view.setAsset(value)
  }

  @ReactProp(name = "contentMode")
  public fun setContentMode(view: AstryxPhotoThumbnailView, value: String?) {
    view.setFill(value != "contain")
  }

  override fun getExportedCustomDirectEventTypeConstants(): MutableMap<String, Any> {
    val base = super.getExportedCustomDirectEventTypeConstants() ?: mutableMapOf()
    return (base +
            mapOf(
                "topThumbnailLoad" to mapOf("registrationName" to "onThumbnailLoad"),
                "topThumbnailError" to mapOf("registrationName" to "onThumbnailError"),
            ))
        .toMutableMap()
  }

  internal companion object {
    const val NAME = "AstryxPhotoThumbnailView"
  }
}
