import ExpoModulesCore

public final class StreamPlaybackModule: Module {
  public func definition() -> ModuleDefinition {
    Name("StreamPlayback")
    AsyncFunction("send") { (action: String, data: String) in
      try StreamPlayer.shared.command(action, data)
    }.runOnQueue(.main)
    AsyncFunction("session") { () -> String in
      StreamPlayer.shared.snapshot(includeQueue: true)
    }.runOnQueue(.main)
    AsyncFunction("state") { () -> String in
      StreamPlayer.shared.snapshot()
    }.runOnQueue(.main)
  }
}
