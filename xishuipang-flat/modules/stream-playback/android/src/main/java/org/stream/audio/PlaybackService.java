package org.stream.audio;

import android.app.*;
import android.content.*;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.*;
import android.media.session.*;
import android.net.Uri;
import android.os.*;
import org.json.JSONObject;
import org.json.JSONArray;

/** Owned by Android, independent of the React activity and JS timers. All calls run on main. */
public final class PlaybackService extends Service {
  static PlaybackService active;
  private static String pending;
  static void update(String data) {
    if (active == null || active.current() == null) pending = data;
    else active.command("queue", data);
  }
  private static final String CHANNEL = "stream_playback";
  private static final int ID = 730;
  private final AudioAttributes attributes = new AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
  private AudioManager manager;
  private AudioFocusRequest audioFocus;
  private MediaSession session;
  private MediaPlayer player;
  private PendingIntent launch;
  private JSONArray queue = new JSONArray();
  private int index, duration, repeat, resumeMs;
  private boolean shuffle;
  private float speed = 1f;
  private long deadline;
  private final Runnable sleep = () -> pause(false);
  private boolean ready, wanted, resume, focused;
  private String error = "", token = "";
  private Bitmap artwork;
  private String artKey = "";
  private final Handler handler = new Handler(Looper.getMainLooper());
  private final Runnable expire = () -> { if (!wanted) stopSelf(); };
  private final BroadcastReceiver noisy = new BroadcastReceiver() {
    @Override public void onReceive(Context c, Intent i) { pause(false); }
  };
  private final AudioManager.OnAudioFocusChangeListener focus = change -> {
    if (change == AudioManager.AUDIOFOCUS_GAIN) {
      if (resume) play();
    } else if (change < 0) {
      pause(change != AudioManager.AUDIOFOCUS_LOSS && (wanted || resume));
    }
  };

  @Override public IBinder onBind(Intent i) { return null; }
  @Override public void onCreate() {
    super.onCreate();
    active = this;
    manager = getSystemService(AudioManager.class);
    if (Build.VERSION.SDK_INT >= 26) {
      audioFocus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
          .setAudioAttributes(attributes).setWillPauseWhenDucked(true)
          .setOnAudioFocusChangeListener(focus, handler).build();
      NotificationChannel channel = new NotificationChannel(CHANNEL, "溪水旁 · 正在播放", NotificationManager.IMPORTANCE_LOW);
      channel.setSound(null, null);
      getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }
    Intent app = getPackageManager().getLaunchIntentForPackage(getPackageName());
    if (app != null) launch = PendingIntent.getActivity(this, 0, app, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    session = new MediaSession(this, "溪水旁");
    session.setSessionActivity(launch);
    session.setCallback(new MediaSession.Callback() {
      @Override public void onPlay() { play(); }
      @Override public void onPause() { pause(false); }
      @Override public void onSkipToNext() { select(index + 1); }
      @Override public void onSkipToPrevious() { select(index - 1); }
      @Override public void onSeekTo(long position) { seek(position); }
      @Override public void onStop() { stopSelf(); }
    });
    IntentFilter filter = new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
    if (Build.VERSION.SDK_INT >= 33) registerReceiver(noisy, filter, Context.RECEIVER_NOT_EXPORTED);
    else registerReceiver(noisy, filter);
  }
  @Override public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent == null) return START_NOT_STICKY;
    String load = intent.getStringExtra("load");
    if (load != null) load(load);
    else command(intent.getAction(), "");
    return START_NOT_STICKY;
  }
  void load(String load) {
    try {
        JSONObject data = new JSONObject(load);
        token = data.getString("token");
        queue = data.getJSONArray("items");
        index = data.getInt("index");
        options(data);
        resumeMs = (int)(1000 * Math.max(0,data.optDouble("position",0)));
        select(index);
        if (pending != null) { command("queue", pending); pending = null; }
    } catch (Exception invalid) { stopSelf(); }
  }
  private void options(JSONObject data) {
    repeat = data.optInt("repeat");
    shuffle = data.optBoolean("shuffle");
    speed = (float)Math.max(.5,Math.min(2,data.optDouble("rate",1)));
    deadline = data.optLong("sleep");
    handler.removeCallbacks(sleep);
    if (deadline > 0) handler.postDelayed(sleep, Math.max(0,deadline-System.currentTimeMillis()));
  }
  private void speed() {
    if (ready && wanted && Build.VERSION.SDK_INT>=23) {
      try { player.setPlaybackParams(player.getPlaybackParams().setSpeed(speed)); }
      catch (RuntimeException unsupported) { speed=1; }
    }
  }
  void command(String action, String value) {
    if (action == null) return;
    switch (action) {
      case "play": play(); break;
      case "pause": pause(false); break;
      case "next": select(index+1); break;
      case "previous": select(index-1); break;
      case "seek": seek((long)(Double.parseDouble(value)*1000)); break;
      case "stop": stopSelf(); break;
      case "queue":
        try {
          JSONObject data = new JSONObject(value);
          if (!token.equals(data.getString("token"))) return;
          JSONArray items = data.getJSONArray("items");
          String id = current().optString("id");
          if (!id.equals(items.getJSONObject(data.getInt("index")).optString("id"))) return;
          for (int i=0; i<items.length(); ++i) {
            if (id.equals(items.getJSONObject(i).optString("id"))) {
              queue = items; index = i;
              float oldSpeed=speed;
              options(data);
              if (oldSpeed!=speed) speed();
              publish(); return;
            }
          }
        } catch (Exception ignored) {}
    }
  }
  private JSONObject current() { return queue.optJSONObject(index); }
  private boolean available(int i) {
    return queue.optJSONObject(i) != null && !queue.optJSONObject(i).optString("url").isEmpty();
  }
  private void select(int i) {
    if (!available(i)) return;
    if (index!=i) { speed=1f; resumeMs=0; }
    releasePlayer();
    index = i; error = ""; wanted = true; resume = false; duration = 0;
    String key = current().optString("art", "lyre");
    if (!key.equals(artKey)) {
      artKey = key;
      BitmapFactory.Options opts = new BitmapFactory.Options();
      opts.inSampleSize = 4;
      int res = key.equals("pulpit") ? R.drawable.stream_pulpit :
        key.equals("sheep") ? R.drawable.stream_sheep : R.drawable.stream_lyre;
      artwork = BitmapFactory.decodeResource(getResources(), res, opts);
    }
    session.setActive(true);
    publish();
    try {
      MediaPlayer p = player = new MediaPlayer();
      p.setAudioAttributes(attributes);
      p.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
      p.setOnPreparedListener(mp -> {
        if (mp != player) return;
        duration = Math.max(0, mp.getDuration());
        ready = true;
        if (resumeMs>0 && resumeMs<duration) seek(resumeMs);
        resumeMs=0;
        if (wanted) play(); else publish();
      });
      p.setOnSeekCompleteListener(mp -> { if (mp == player) publish(); });
      p.setOnErrorListener((mp, what, extra) -> { if (mp == player) fail(); return true; });
      p.setOnCompletionListener(mp -> {
        if (mp != player) return;
        int next = index+1;
        if (repeat==2) next=index;
        else if (shuffle && queue.length()>1) next=(index+1+new java.util.Random().nextInt(queue.length()-1))%queue.length();
        else if (next>=queue.length() && repeat==1) next=0;
        if (wanted && available(next)) select(next);
        else { pause(false); seek(0); }
      });
      Uri source=Uri.parse(current().getString("url"));
      if ("asset".equals(source.getScheme()) && ("/media/welcome.mp3".equals(source.getPath()) || "/media/travel.mp3".equals(source.getPath()))) {
        try (android.content.res.AssetFileDescriptor fd=getAssets().openFd(source.getPath().substring(1))) {
          p.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
        }
      } else p.setDataSource(this,source);
      p.prepareAsync();
    } catch (Exception e) { fail(); }
  }
  private void fail() {
    releasePlayer();
    error = "播放失败，请检查下载或网络后重试";
    pause(false);
  }
  private void play() {
    if (current() == null) return;
    if (player == null) { select(index); return; }
    wanted = true; resume = false;
    publish(); // Enter foreground before requesting audio focus on Android 15+.
    if (!ready) return;
    if (!focused) {
      int result = Build.VERSION.SDK_INT >= 26 ? manager.requestAudioFocus(audioFocus)
          : manager.requestAudioFocus(focus, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
      focused = result == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
    }
    if (!focused) { pause(false); return; }
    try { player.start(); speed(); publish(); } catch (IllegalStateException e) { fail(); }
  }
  private void abandon() {
    if (!focused) return;
    if (Build.VERSION.SDK_INT >= 26) manager.abandonAudioFocusRequest(audioFocus);
    else manager.abandonAudioFocus(focus);
    focused = false;
  }
  private void pause(boolean transientLoss) {
    wanted = false; resume = transientLoss;
    if (ready && player.isPlaying()) player.pause();
    if (!transientLoss) abandon();
    if (current() != null) publish();
  }
  private void seek(long position) {
    if (ready) player.seekTo((int)Math.max(0, duration>0 ? Math.min(position, duration) : position));
  }
  private Notification.Action button(int icon, String label, String action) {
    Intent intent = new Intent(this, PlaybackService.class).setAction(action);
    PendingIntent pi = PendingIntent.getService(this, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    return new Notification.Action.Builder(icon, label, pi).build();
  }
  private void publish() {
    boolean prev = available(index-1), next = available(index+1);
    String title = current().optString("title"), artist = current().optString("author");
    MediaMetadata.Builder meta = new MediaMetadata.Builder()
        .putString(MediaMetadata.METADATA_KEY_TITLE, title)
        .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
        .putString(MediaMetadata.METADATA_KEY_ALBUM, "溪水旁")
        .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, artwork);
    if (duration > 0) meta.putLong(MediaMetadata.METADATA_KEY_DURATION, duration);
    session.setMetadata(meta.build());
    long actions = PlaybackState.ACTION_PLAY_PAUSE | PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE |
        PlaybackState.ACTION_STOP | (ready ? PlaybackState.ACTION_SEEK_TO : 0) |
        (prev ? PlaybackState.ACTION_SKIP_TO_PREVIOUS : 0) | (next ? PlaybackState.ACTION_SKIP_TO_NEXT : 0);
    boolean running = ready && player.isPlaying();
    int state = running ? PlaybackState.STATE_PLAYING : !wanted ? PlaybackState.STATE_PAUSED : PlaybackState.STATE_BUFFERING;
    session.setPlaybackState(new PlaybackState.Builder().setActions(actions)
        .setState(state, ready ? player.getCurrentPosition() : 0, running ? speed : 0f).build());
    Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CHANNEL) : new Notification.Builder(this);
    Notification.MediaStyle style = new Notification.MediaStyle().setMediaSession(session.getSessionToken());
    int count = 1;
    if (prev) { b.addAction(button(android.R.drawable.ic_media_previous,"上一首","previous")); count++; }
    b.addAction(wanted ? button(android.R.drawable.ic_media_pause,"暂停","pause") : button(android.R.drawable.ic_media_play,"播放","play"));
    if (next) { b.addAction(button(android.R.drawable.ic_media_next,"下一首","next")); count++; }
    style.setShowActionsInCompactView(count==3 ? new int[]{0,1,2} : count==2 ? new int[]{0,1} : new int[]{0});
    Notification note = b.setSmallIcon(android.R.drawable.ic_media_play).setLargeIcon(artwork)
        .setContentTitle(title).setContentText(artist).setContentIntent(launch)
        .setStyle(style).setOnlyAlertOnce(true).setOngoing(wanted).setVisibility(Notification.VISIBILITY_PUBLIC).build();
    handler.removeCallbacks(expire);
    if (wanted) startForeground(ID, note);
    else {
      getSystemService(NotificationManager.class).notify(ID, note);
      stopForeground(false);
      handler.postDelayed(expire, 30*60*1000L);
    }
  }
  String sessionInfo() {
    if (current() == null) return "";
    try { return new JSONObject(snapshot()).put("items", queue).toString(); }
    catch (Exception ignored) { return ""; }
  }
  String snapshot() {
    if (current()==null) return "";
    try {
      return new JSONObject().put("token", token).put("rate",speed).put("id", current().getString("id"))
          .put("playing", wanted).put("loading", wanted && !ready).put("error", error)
          .put("position", ready ? player.getCurrentPosition()/1000.0 : 0)
          .put("duration", duration/1000.0).toString();
    } catch (Exception e) { return ""; }
  }
  private void releasePlayer() {
    ready = false;
    if (player != null) { player.release(); player = null; }
  }
  @Override public void onDestroy() {
    handler.removeCallbacks(sleep);
    active = null;
    pending = null;
    handler.removeCallbacks(expire);
    releasePlayer();
    unregisterReceiver(noisy);
    abandon();
    session.release();
    stopForeground(true);
    getSystemService(NotificationManager.class).cancel(ID);
    super.onDestroy();
  }
}
