package expo.modules.shortcut

import android.content.Context
import android.content.Intent
import android.content.pm.ShortcutInfo
import android.content.pm.ShortcutManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.drawable.Icon
import android.net.Uri
import android.os.Build

/** One shortcut: under the app's icon when someone holds it, and as an icon of its own on the home screen. */
internal class Shortcuts(private val context: Context) {
  // Android 8 and up.
  private val manager: ShortcutManager?
    get() = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.getSystemService(ShortcutManager::class.java) else null

  fun canPin(): Boolean = manager?.isRequestPinShortcutSupported == true

  fun isPinned(id: String): Boolean = manager?.pinnedShortcuts?.any { it.id == id } == true

  fun offer(id: String, title: String, url: String): Boolean =
    manager?.setDynamicShortcuts(listOf(build(id, title, url))) == true

  /** The phone asks whether to add it. */
  fun pin(id: String, title: String, url: String): Boolean =
    canPin() && manager?.requestPinShortcut(build(id, title, url), null) == true

  private fun build(id: String, title: String, url: String): ShortcutInfo {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName)
    return ShortcutInfo.Builder(context, id).setShortLabel(title).setLongLabel(title).setIcon(Icon.createWithAdaptiveBitmap(picture())).setIntent(intent).build()
  }

  /** A white plus on purple, like the button in the app. Phones cut the edges off to their own shape. */
  private fun picture(): Bitmap {
    val size = 432
    val bitmap = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bitmap)
    canvas.drawColor(Color.parseColor("#8E3FA8"))
    val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    paint.color = Color.WHITE
    paint.strokeWidth = 30f
    paint.strokeCap = Paint.Cap.ROUND
    val middle = size / 2f
    canvas.drawLine(middle - 72f, middle, middle + 72f, middle, paint)
    canvas.drawLine(middle, middle - 72f, middle, middle + 72f, paint)
    return bitmap
  }
}
