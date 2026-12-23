package org.stream.audio

import android.content.Intent
import android.os.Build
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class StreamPlaybackModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("StreamPlayback")
    AsyncFunction("send") { action: String, data: String ->
      val context = requireNotNull(appContext.reactContext)
      val service = PlaybackService.active
      if (action == "queue") {
        PlaybackService.update(data)
      } else if (action == "load") {
        val intent = Intent(context, PlaybackService::class.java).putExtra("load", data)
        if (service != null) service.load(data)
        else if (Build.VERSION.SDK_INT >= 26) context.startForegroundService(intent)
        else context.startService(intent)
      } else {
        service?.command(action, data)
      }
      Unit
    }.runOnQueue(Queues.MAIN)
    AsyncFunction("session") { PlaybackService.active?.sessionInfo() ?: "" }.runOnQueue(Queues.MAIN)
    AsyncFunction("state") { PlaybackService.active?.snapshot() ?: "" }.runOnQueue(Queues.MAIN)
  }
}
