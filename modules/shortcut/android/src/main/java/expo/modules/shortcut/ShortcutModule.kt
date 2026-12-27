package expo.modules.shortcut

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ShortcutModule : Module() {
  private val shortcuts: Shortcuts
    get() = Shortcuts(appContext.reactContext ?: throw Exceptions.ReactContextLost())

  override fun definition() = ModuleDefinition {
    Name("Shortcut")

    Function("canPin") { shortcuts.canPin() }

    Function("isPinned") { id: String -> shortcuts.isPinned(id) }

    AsyncFunction("offer") { id: String, title: String, url: String -> shortcuts.offer(id, title, url) }

    AsyncFunction("pin") { id: String, title: String, url: String -> shortcuts.pin(id, title, url) }
  }
}
