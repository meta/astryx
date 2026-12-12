// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's view manager of the native component `AstryxIconView`: it creates the
// engine-neutral AstryxIconView (AstryxIconView.kt), lets the view's runtime decide its remote and file masks (a
// Preview project's runtime draws local masks only: AstryxIconSource), and writes each prop to the view's seam host.
package org.astryx.platform.icons

import com.facebook.react.bridge.ReactContext
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.modules.network.OkHttpClientProvider
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxIconViewManagerDelegate
import com.facebook.react.viewmanagers.AstryxIconViewManagerInterface
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.storage.StorageNamespace

/** Public: the view manager of the native component `AstryxIconView`, created by name through the package; its contract is the component spec. */
@ReactModule(name = AstryxIconViewManager.NAME)
public class AstryxIconViewManager : SimpleViewManager<AstryxIconView>(), AstryxIconViewManagerInterface<AstryxIconView> {
  private val delegate: ViewManagerDelegate<AstryxIconView> = AstryxIconViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<AstryxIconView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(reactContext: ThemedReactContext): AstryxIconView =
      AstryxIconView(reactContext).also { view -> view.mayLoadSource = { uri -> ReactIconSources.mayLoad(reactContext, uri) } }

  override fun onAfterUpdateTransaction(view: AstryxIconView) {
    super.onAfterUpdateTransaction(view)
    view.host.didUpdateProps()
  }

  override fun setUri(view: AstryxIconView, value: String?) {
    view.host.uri = value
  }

  override fun setScale(view: AstryxIconView, value: Float) {
    view.host.scale = value.toDouble()
  }

  // The resolved Android colour (resource colours included) on the view's own colour path.
  override fun setTintColor(view: AstryxIconView, value: Int?) {
    view.tint = value
  }

  override fun setMirrored(view: AstryxIconView, value: Boolean) {
    view.host.mirrored = value
  }

  internal companion object {
    const val NAME = "AstryxIconView"
  }
}

/** React Native's side of the icon masks: which remote and file masks a runtime's views draw, and the HTTP client. */
internal object ReactIconSources {
  /** Whether views of [context]'s runtime may draw [uri], a remote mask or a file (the namespace is looked up here). */
  fun mayLoad(context: ThemedReactContext, uri: String): Boolean {
    val runtime: ReactContext = context.reactApplicationContext ?: return false
    val namespace = StorageNamespace.of(runtime)
    return AstryxIconSource.mayLoad(uri, namespace == StorageNamespace.APP) { AstryxProjectNetworking.isAllowedLocalUri(runtime, namespace, it) }
  }

  /** Remote masks load through React Native's OkHttp client (the app's client factory, cookies and interceptors). */
  fun install() {
    AstryxIconView.httpClientFactory = { OkHttpClientProvider.createClient() }
  }
}
