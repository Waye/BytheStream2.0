import AVFoundation
import MediaPlayer
import UIKit

// The player and command targets outlive React screens. Only the main queue mutates state.
final class StreamPlayer: NSObject {
  static let shared = StreamPlayer()

  private struct Track: Decodable {
    let id, title, author, art, url: String
  }
  private struct Playlist: Decodable {
    let token: String
    let index: Int
    let items: [Track]
    let rate, sleep, position: Double?
    let `repeat`: Int?
    let shuffle: Bool?
  }
  private let player = AVPlayer()
  private let audio = AVAudioSession.sharedInstance()
  private let remote = MPRemoteCommandCenter.shared()
  private var list: [Track] = []
  private var token = ""
  private var index = 0
  private var repeatMode = 0
  private var shuffle = false
  private var speed: Float = 1
  private var timer: Timer?
  private func options(_ data: Playlist) {
    repeatMode = data.repeat ?? 0
    shuffle = data.shuffle ?? false
    let rate = Float(max(0.5,min(2,data.rate ?? 1)))
    if speed != rate {
      speed = rate
      if wanted { player.rate = speed }
    }
    timer?.invalidate()
    if let deadline = data.sleep, deadline > 0 {
      timer = Timer.scheduledTimer(withTimeInterval:max(0.01,deadline/1000-Date().timeIntervalSince1970),repeats:false) { [weak self] _ in self?.pause() }
    }
  }
  private var wanted = false
  private var resume = false
  private var failure = ""
  private var itemStatus: NSKeyValueObservation?
  private var rateStatus: NSKeyValueObservation?
  private var picture: MPMediaItemArtwork?
  private var artworkKey = ""
  private var current: Track? { list.indices.contains(index) ? list[index] : nil }
  private func available(_ i: Int) -> Bool { list.indices.contains(i) && !list[i].url.isEmpty }
  private var position: Double { player.currentTime().seconds.isFinite ? player.currentTime().seconds : 0 }
  private var duration: Double {
    let d = player.currentItem?.duration.seconds ?? 0
    return d.isFinite ? d : 0
  }
  private override init() {
    super.init()
    let center = NotificationCenter.default
    center.addObserver(self, selector: #selector(ended), name: .AVPlayerItemDidPlayToEndTime, object: nil)
    center.addObserver(self, selector: #selector(failed), name: .AVPlayerItemFailedToPlayToEndTime, object: nil)
    center.addObserver(self, selector: #selector(interrupted), name: AVAudioSession.interruptionNotification, object: audio)
    center.addObserver(self, selector: #selector(route), name: AVAudioSession.routeChangeNotification, object: audio)
    install(remote.playCommand) { self.play() }
    install(remote.pauseCommand) { self.pause() }
    install(remote.togglePlayPauseCommand) { self.wanted ? self.pause() : self.play() }
    install(remote.previousTrackCommand) { self.select(self.index - 1) }
    install(remote.nextTrackCommand) { self.select(self.index + 1) }
    install(remote.stopCommand) { self.stop() }
    remote.changePlaybackPositionCommand.addTarget { event in
      guard let seek = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
      DispatchQueue.main.async { self.seek(seek.positionTime) }
      return .success
    }
    rateStatus = player.observe(\.timeControlStatus) { [weak self] _, _ in
      DispatchQueue.main.async { self?.publish() }
    }
  }
  private func install(_ command: MPRemoteCommand, action: @escaping () -> Void) {
    command.addTarget { _ in
      DispatchQueue.main.async { action() }
      return .success
    }
  }
  func command(_ action: String, _ value: String) throws {
    switch action {
    case "load", "queue":
      let data = try JSONDecoder().decode(Playlist.self, from: Data(value.utf8))
      if action == "queue" {
        guard token == data.token, data.items.indices.contains(data.index), data.items[data.index].id == current?.id, let i = data.items.firstIndex(where: { $0.id == current?.id }) else { return }
        list = data.items
        index = i
        options(data)
        publish()
      } else {
        guard data.items.indices.contains(data.index), !data.items[data.index].url.isEmpty else { throw URLError(.badURL) }
        list = data.items
        token = data.token
        options(data)
        select(data.index, fromLoad:true)
        if let position = data.position, position > 0 { seek(position) }
      }
    case "play": play()
    case "pause": pause()
    case "seek": if let seconds = Double(value) { seek(seconds) }
    case "stop": stop()
    default: break
    }
  }
  private func select(_ i: Int, fromLoad:Bool = false) {
    guard available(i), let url = URL(string: list[i].url) else { return }
    if !fromLoad && current?.id != list[i].id { speed = 1 }
    index = i
    failure = ""
    itemStatus = nil
    let item = AVPlayerItem(url: url)
    player.replaceCurrentItem(with: item)
    itemStatus = item.observe(\.status, options: [.initial,.new]) { [weak self] item, _ in
      DispatchQueue.main.async {
        guard let self = self, item === self.player.currentItem else { return }
        if item.status == .failed { self.fail() } else { self.publish() }
      }
    }
    play()
  }
  private func play() {
    guard player.currentItem != nil else { return }
    if player.currentItem?.status == .failed { select(index); return }
    do {
      try audio.setCategory(.playback, mode: .spokenAudio)
      try audio.setActive(true)
      failure = ""
      resume = false
      wanted = true
      player.rate = speed
      publish()
    } catch { fail() }
  }
  private func pause(_ temporary: Bool = false) {
    resume = temporary && (wanted || resume)
    wanted = false
    player.pause()
    publish()
    if !temporary { try? audio.setActive(false, options: .notifyOthersOnDeactivation) }
  }
  private func seek(_ seconds: Double) {
    guard seconds.isFinite else { return }
    player.seek(to: CMTime(seconds: max(0, seconds), preferredTimescale: 600),
                toleranceBefore: .zero, toleranceAfter: .zero) { _ in
      DispatchQueue.main.async { self.publish() }
    }
  }
  private func fail() {
    failure = "播放失败，请检查下载或网络后重试"
    pause()
  }
  private func stop() {
    timer?.invalidate()
    pause()
    itemStatus = nil
    player.replaceCurrentItem(with: nil)
    list = []
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
  }
  @objc private func failed(_ n: Notification) {
    DispatchQueue.main.async { if n.object as? AVPlayerItem === self.player.currentItem { self.fail() } }
  }
  @objc private func ended(_ n: Notification) {
    DispatchQueue.main.async {
      guard n.object as? AVPlayerItem === self.player.currentItem else { return }
      var next = self.index+1
      if self.repeatMode == 2 { next = self.index }
      else if self.shuffle && self.list.count>1 { next = (self.index + Int.random(in:1..<self.list.count)) % self.list.count }
      else if next == self.list.count && self.repeatMode == 1 { next = 0 }
      if self.wanted && self.available(next) { self.select(next) }
      else { self.pause(); self.seek(0) }
    }
  }
  @objc private func interrupted(_ n: Notification) {
    guard let code = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt else { return }
    let flags = n.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
    DispatchQueue.main.async {
      if code == AVAudioSession.InterruptionType.began.rawValue { self.pause(true) }
      else if self.resume && AVAudioSession.InterruptionOptions(rawValue: flags).contains(.shouldResume) { self.play() }
      else { self.resume = false }
    }
  }
  @objc private func route(_ n: Notification) {
    if let code = n.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt,
       code == AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue {
      DispatchQueue.main.async { self.pause() }
    }
  }
  private func publish() {
    guard let track = current else { return }
    if track.art != artworkKey {
      artworkKey = track.art
      picture = UIImage(named: "Stream" + track.art + ".jpg").map { image in
        MPMediaItemArtwork(boundsSize: image.size) { _ in image }
      }
    }
    var info: [String:Any] = [
      MPMediaItemPropertyTitle: track.title,
      MPMediaItemPropertyArtist: track.author,
      MPMediaItemPropertyAlbumTitle: "溪水旁",
      MPNowPlayingInfoPropertyElapsedPlaybackTime: position,
      MPNowPlayingInfoPropertyPlaybackRate: player.timeControlStatus == .playing ? Double(speed) : 0.0
    ]
    if let picture = picture { info[MPMediaItemPropertyArtwork] = picture }
    if duration > 0 { info[MPMediaItemPropertyPlaybackDuration] = duration }
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    remote.nextTrackCommand.isEnabled = available(index+1)
    remote.previousTrackCommand.isEnabled = available(index-1)
    remote.changePlaybackPositionCommand.isEnabled = duration > 0
  }
  func snapshot(includeQueue: Bool = false) -> String {
    guard let track = current else { return "" }
    var state: [String:Any] = ["id":track.id,"token":token,"playing":wanted,
      "loading":wanted && player.currentItem?.status == .unknown,
      "position":position,"rate":Double(speed),"duration":duration,"error":failure]
    if includeQueue {
      state["items"] = list.map { ["title":$0.title, "author":$0.author, "id":$0.id, "url":$0.url] }
    }
    guard let data = try? JSONSerialization.data(withJSONObject: state) else { return "" }
    return String(data:data, encoding:.utf8) ?? ""
  }
}
