package io.github.exitis.weekcalendar

import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.view.View
import android.view.ViewGroup
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import kotlin.math.max

class MainActivity : TauriActivity() {
  private var bridgeAttached = false
  private lateinit var backCallback: OnBackPressedCallback

  private inner class AndroidBridge {
    @JavascriptInterface
    fun setTheme(isDark: Boolean) {
      runOnUiThread { applyBarTheme(isDark) }
    }

    @JavascriptInterface
    fun shareText(title: String, text: String): Boolean {
      return try {
        val intent = Intent(Intent.ACTION_SEND).apply {
          type = "text/plain"
          putExtra(Intent.EXTRA_SUBJECT, title)
          putExtra(Intent.EXTRA_TEXT, text)
        }
        startActivity(Intent.createChooser(intent, title))
        true
      } catch (_: Exception) {
        false
      }
    }
  }

  private fun applyBarTheme(isDark: Boolean) {
    val barBg = if (isDark) Color.parseColor("#0C0C0B") else Color.parseColor("#F4F2EC")
    window.decorView.setBackgroundColor(barBg)
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.VANILLA_ICE_CREAM) {
      @Suppress("DEPRECATION")
      window.statusBarColor = barBg
      @Suppress("DEPRECATION")
      window.navigationBarColor = barBg
    }
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      window.isNavigationBarContrastEnforced = false
    }
    val controller = WindowInsetsControllerCompat(window, window.decorView)
    controller.isAppearanceLightStatusBars = !isDark
    controller.isAppearanceLightNavigationBars = !isDark
  }

  private fun findWebView(view: View?): WebView? {
    if (view == null) return null
    if (view is WebView) return view
    if (view is ViewGroup) {
      for (i in 0 until view.childCount) {
        val found = findWebView(view.getChildAt(i))
        if (found != null) return found
      }
    }
    return null
  }

  private fun ensureBridgeAttached(): WebView? {
    val wv = findWebView(findViewById(android.R.id.content)) ?: return null
    if (!bridgeAttached) {
      wv.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
      bridgeAttached = true
    }
    return wv
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)

    // Handle edge-to-edge cleanly across all Android versions (3-button nav, gesture bar, punch-hole, IME keyboard)
    WindowCompat.setDecorFitsSystemWindows(window, false)

    val isNight = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
      Configuration.UI_MODE_NIGHT_YES
    applyBarTheme(isNight)

    val content = findViewById<View>(android.R.id.content)
    ViewCompat.setOnApplyWindowInsetsListener(content) { view, insets ->
      val bars = insets.getInsets(
        WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
      )
      val ime = insets.getInsets(WindowInsetsCompat.Type.ime())
      view.setPadding(
        bars.left,
        bars.top,
        bars.right,
        max(bars.bottom, ime.bottom)
      )
      WindowInsetsCompat.CONSUMED
    }
    ViewCompat.requestApplyInsets(content)

    content.post { ensureBridgeAttached() }

    backCallback = object : OnBackPressedCallback(true) {
      override fun handleOnBackPressed() {
        val wv = ensureBridgeAttached()
        if (wv == null) {
          isEnabled = false
          onBackPressedDispatcher.onBackPressed()
          isEnabled = true
          return
        }
        wv.evaluateJavascript(
          "(function(){try{return !!(window.WC&&typeof window.WC.handleBack==='function'&&window.WC.handleBack());}catch(e){return false;}})()"
        ) { result ->
          if (result != "true") {
            isEnabled = false
            onBackPressedDispatcher.onBackPressed()
            isEnabled = true
          }
        }
      }
    }
    onBackPressedDispatcher.addCallback(this, backCallback)
  }

  override fun onResume() {
    super.onResume()
    findViewById<View>(android.R.id.content)?.post { ensureBridgeAttached() }
  }
}
