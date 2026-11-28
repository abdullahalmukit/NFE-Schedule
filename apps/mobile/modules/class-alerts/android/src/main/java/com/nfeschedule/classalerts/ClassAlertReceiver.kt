package com.nfeschedule.classalerts

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** The alarm (show what is due now, set the next one) and "notification swiped away". */
class ClassAlertReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == ClassAlerts.ACTION_DISMISS) {
      // A swiped-away card stays away (the live card of the same class still comes).
      intent.getStringExtra(ClassAlerts.EXTRA_KEY)?.let { ClassAlerts.dismissed(context, it) }
      return
    }
    ClassAlerts.refresh(context)
  }
}

/** After a restart, an app update or a clock change: alarms are set again from the saved list. */
class ClassAlertBootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    ClassAlerts.refresh(context)
  }
}
