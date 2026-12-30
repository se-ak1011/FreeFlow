package expo.modules.quiet

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The phone's own Do Not Disturb. Someone allows it once, on a page of the phone. */
class QuietModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val manager: NotificationManager
    get() = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

  override fun definition() = ModuleDefinition {
    Name("Quiet")

    Function("allowed") { manager.isNotificationPolicyAccessGranted }

    Function("isOn") { manager.currentInterruptionFilter > NotificationManager.INTERRUPTION_FILTER_ALL }

    // Priority is what the phone itself switches on: alarms and whoever someone chose still come through.
    Function("set") { on: Boolean ->
      manager.setInterruptionFilter(if (on) NotificationManager.INTERRUPTION_FILTER_PRIORITY else NotificationManager.INTERRUPTION_FILTER_ALL)
    }

    Function("ask") {
      context.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
  }
}
