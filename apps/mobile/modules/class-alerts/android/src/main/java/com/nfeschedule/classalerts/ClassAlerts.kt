package com.nfeschedule.classalerts

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.view.View
import android.widget.RemoteViews
import org.json.JSONArray
import org.json.JSONObject

/** One class, as computed by the app (packages/core `classAlerts`). */
data class ClassAlertItem(
  val id: String,
  val course: String,
  val meta: String,
  val startMs: Long,
  val endMs: Long,
  val remindMs: Long?,
  val url: String,
)

/** Texts in the reader's language, sent by the app with the list. */
data class ClassAlertLabels(
  val live: String,
  val soon: String,
  val left: String,
  val inTime: String,
  val liveChannel: String,
  val soonChannel: String,
)

/**
 * The phone's own class notification: an "upcoming" card from `remindMs`, the
 * live card with a progress bar from the start, nothing after the end.
 *
 * The app saves the list of the next days' classes; [refresh] shows what is
 * due now and sets one alarm for the next change (or in a minute while a class
 * runs, to move the progress bar). The time chip is a system countdown, so it
 * stays right even when Android delays the alarm.
 */
object ClassAlerts {
  const val ACTION_REFRESH = "com.nfeschedule.classalerts.REFRESH"
  const val ACTION_DISMISS = "com.nfeschedule.classalerts.DISMISS"
  const val EXTRA_KEY = "key"

  /** Same id as the app's reminder channel (apps/mobile/src/reminders/schedule.ts). */
  private const val SOON_CHANNEL = "reminders"
  private const val LIVE_CHANNEL = "class_live"
  private const val TAG = "class-alert"
  private const val TICK_MS = 60_000L

  private const val PREFS = "class_alerts"
  private const val K_ITEMS = "items"
  private const val K_LABELS = "labels"
  private const val K_SHOWN = "shown"
  private const val K_DISMISSED = "dismissed"

  private enum class State { SOON, LIVE }

  // ------------------------------------------------------------------ saved list

  fun save(context: Context, itemsJson: String, labelsJson: String) {
    // Parse first, so a bad list never replaces a good one.
    parseItems(itemsJson)
    parseLabels(labelsJson)
    prefs(context).edit().putString(K_ITEMS, itemsJson).putString(K_LABELS, labelsJson).apply()
  }

  fun clear(context: Context) {
    prefs(context).edit().remove(K_ITEMS).apply()
    refresh(context)
  }

  fun dismissed(context: Context, key: String) {
    val p = prefs(context)
    val set = p.getStringSet(K_DISMISSED, emptySet())!!.toMutableSet()
    set.add(key)
    p.edit().putStringSet(K_DISMISSED, set).apply()
  }

  private fun prefs(context: Context) = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  private fun parseItems(json: String): List<ClassAlertItem> {
    val a = JSONArray(json)
    return (0 until a.length()).map { i ->
      val o = a.getJSONObject(i)
      ClassAlertItem(
        id = o.getString("id"),
        course = o.getString("course"),
        meta = o.optString("meta"),
        startMs = o.getLong("startMs"),
        endMs = o.getLong("endMs"),
        remindMs = if (o.isNull("remindMs")) null else o.getLong("remindMs"),
        url = o.getString("url"),
      )
    }
  }

  private fun parseLabels(json: String): ClassAlertLabels {
    val o = JSONObject(json)
    return ClassAlertLabels(
      live = o.getString("live"),
      soon = o.getString("soon"),
      left = o.getString("left"),
      inTime = o.getString("in"),
      liveChannel = o.getString("liveChannel"),
      soonChannel = o.getString("soonChannel"),
    )
  }

  // ------------------------------------------------------------------ show what is due

  fun refresh(context: Context) {
    val p = prefs(context)
    val items = runCatching { parseItems(p.getString(K_ITEMS, null) ?: "[]") }.getOrDefault(emptyList())
    val labels = runCatching { parseLabels(p.getString(K_LABELS, null) ?: "") }.getOrNull()
    val nm = context.getSystemService(NotificationManager::class.java)
    val now = System.currentTimeMillis()
    val dismissed = p.getStringSet(K_DISMISSED, emptySet())!!
    val wasShown = p.getStringSet(K_SHOWN, emptySet())!!

    if (labels != null) ensureChannels(nm, labels)
    val shown = mutableSetOf<String>()
    var next = Long.MAX_VALUE
    var running = false
    for (item in items) {
      for (t in listOfNotNull(item.remindMs, item.startMs, item.endMs)) {
        if (t > now && t < next) next = t
      }
      val state = when {
        now >= item.endMs -> null
        now >= item.startMs -> State.LIVE
        item.remindMs != null && now >= item.remindMs -> State.SOON
        else -> null
      } ?: continue
      if (state == State.LIVE) running = true
      val key = key(item, state)
      if (labels == null || key in dismissed) continue
      nm.notify(TAG, key.hashCode(), build(context, item, state, labels, key, now))
      shown.add(key)
    }
    for (key in wasShown - shown) nm.cancel(TAG, key.hashCode())

    // Forget dismissals of classes no longer in the list.
    val ids = items.map { it.id }.toSet()
    p.edit()
      .putStringSet(K_SHOWN, shown)
      .putStringSet(K_DISMISSED, dismissed.filter { it.substringBeforeLast('|') in ids }.toSet())
      .apply()

    if (running) next = minOf(next, now + TICK_MS)
    setAlarm(context, next)
  }

  private fun key(item: ClassAlertItem, state: State) = "${item.id}|${state.name}"

  private fun ensureChannels(nm: NotificationManager, labels: ClassAlertLabels) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    // The reminder channel may already exist (made by the app); its name is kept up to date.
    nm.createNotificationChannel(
      NotificationChannel(SOON_CHANNEL, labels.soonChannel, NotificationManager.IMPORTANCE_HIGH),
    )
    nm.createNotificationChannel(
      NotificationChannel(LIVE_CHANNEL, labels.liveChannel, NotificationManager.IMPORTANCE_LOW).apply {
        setShowBadge(false)
      },
    )
  }

  private fun build(
    context: Context,
    item: ClassAlertItem,
    state: State,
    labels: ClassAlertLabels,
    key: String,
    now: Long,
  ): Notification {
    val live = state == State.LIVE
    val small = views(context, R.layout.class_alert_small, item, live, labels, now)
    val big = views(context, R.layout.class_alert_big, item, live, labels, now)

    val b =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        Notification.Builder(context, if (live) LIVE_CHANNEL else SOON_CHANNEL)
      } else {
        @Suppress("DEPRECATION")
        Notification.Builder(context).setPriority(
          if (live) Notification.PRIORITY_LOW else Notification.PRIORITY_HIGH,
        )
      }
    // Android draws the header: the NFE mark and the app name. The state label
    // ("Class in progress" / "Upcoming") is shown once, inside the card.
    b.setSmallIcon(R.drawable.class_alert_icon)
      .setColor(context.getColor(R.color.class_alert_brand))
      .setStyle(Notification.DecoratedCustomViewStyle())
      .setCustomContentView(small)
      .setCustomBigContentView(big)
      // Plain texts for the lock screen, watches and screen readers.
      .setContentTitle(item.course)
      .setContentText(item.meta)
      .setWhen(if (live) item.startMs else item.remindMs ?: now)
      .setShowWhen(true)
      .setOnlyAlertOnce(true)
      .setOngoing(live)
      .setCategory(if (live) Notification.CATEGORY_PROGRESS else Notification.CATEGORY_REMINDER)
      .setVisibility(Notification.VISIBILITY_PUBLIC)
      .setContentIntent(openIntent(context, item, key))
      .setDeleteIntent(dismissIntent(context, key))
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      // Gone at the class end even if an alarm comes late. The upcoming card
      // stays until then too: Android may delay the start alarm by minutes, and
      // the next refresh swaps it for the live card.
      b.setTimeoutAfter(maxOf(1L, item.endMs - now))
    }
    // "Clear all" leaves the card; a swipe on the card itself still removes
    // it (Android 14+), and the delete intent remembers that.
    return b.build().apply { flags = flags or Notification.FLAG_NO_CLEAR }
  }

  private fun views(
    context: Context,
    layout: Int,
    item: ClassAlertItem,
    live: Boolean,
    labels: ClassAlertLabels,
    now: Long,
  ): RemoteViews {
    val v = RemoteViews(context.packageName, layout)
    fun show(id: Int, on: Boolean) = v.setViewVisibility(id, if (on) View.VISIBLE else View.GONE)
    show(R.id.class_alert_dot_live, live)
    show(R.id.class_alert_label_live, live)
    show(R.id.class_alert_dot_soon, !live)
    show(R.id.class_alert_label_soon, !live)
    v.setTextViewText(R.id.class_alert_label_live, labels.live)
    v.setTextViewText(R.id.class_alert_label_soon, labels.soon)
    v.setTextViewText(R.id.class_alert_title, item.course)
    v.setTextViewText(R.id.class_alert_meta, item.meta)
    show(R.id.class_alert_meta, item.meta.isNotBlank())

    // Countdown to the end (live) or the start (upcoming), kept by the system.
    val target = if (live) item.endMs else item.startMs
    val base = SystemClock.elapsedRealtime() + maxOf(0L, target - now)
    v.setChronometer(R.id.class_alert_chip, base, if (live) labels.left else labels.inTime, true)
    v.setChronometerCountDown(R.id.class_alert_chip, true)

    show(R.id.class_alert_progress, live)
    if (live) {
      val total = (item.endMs - item.startMs).coerceAtLeast(1L)
      val done = ((now - item.startMs).coerceIn(0L, total) * 1000 / total).toInt()
      v.setProgressBar(R.id.class_alert_progress, 1000, done, false)
    }
    return v
  }

  private fun openIntent(context: Context, item: ClassAlertItem, key: String): PendingIntent {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse(item.url))
      .setPackage(context.packageName)
      .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
    return PendingIntent.getActivity(
      context,
      key.hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  private fun dismissIntent(context: Context, key: String): PendingIntent {
    val intent = Intent(context, ClassAlertReceiver::class.java)
      .setAction(ACTION_DISMISS)
      .putExtra(EXTRA_KEY, key)
    return PendingIntent.getBroadcast(
      context,
      key.hashCode(),
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
  }

  // ------------------------------------------------------------------ next wake-up

  private fun setAlarm(context: Context, at: Long) {
    val am = context.getSystemService(AlarmManager::class.java)
    val pi = PendingIntent.getBroadcast(
      context,
      0,
      Intent(context, ClassAlertReceiver::class.java).setAction(ACTION_REFRESH),
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    if (at == Long.MAX_VALUE) {
      am.cancel(pi)
      return
    }
    // Exact when Android allows it; otherwise Android may move it by a few minutes.
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
    if (exact) {
      am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    } else {
      am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }
  }
}
