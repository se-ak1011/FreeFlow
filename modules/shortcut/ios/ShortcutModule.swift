import ExpoModulesCore
import UIKit

private let pressed = Notification.Name("FreeFlowShortcutPressed")

/// The page someone asked for by holding the app's icon, until the app has read it.
private enum Waiting {
  static var url: String?
}

/// Hears about it both when the app was closed and when it was still open.
public class ShortcutAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, performActionFor shortcutItem: UIApplicationShortcutItem, completionHandler: @escaping (Bool) -> Void) {
    Waiting.url = shortcutItem.type
    NotificationCenter.default.post(name: pressed, object: nil)
    completionHandler(true)
  }
}

public class ShortcutModule: Module {
  private var observer: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("Shortcut")

    Events("onPress")

    AsyncFunction("offer") { (id: String, title: String, url: String) -> Bool in
      UIApplication.shared.shortcutItems = [
        UIApplicationShortcutItem(type: url, localizedTitle: title, localizedSubtitle: nil, icon: UIApplicationShortcutIcon(type: .compose), userInfo: nil)
      ]
      return true
    }.runOnQueue(.main)

    AsyncFunction("take") { () -> String? in
      let url = Waiting.url
      Waiting.url = nil
      return url
    }.runOnQueue(.main)

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(forName: pressed, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onPress", [:])
      }
    }

    OnStopObserving {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
      self.observer = nil
    }
  }
}
