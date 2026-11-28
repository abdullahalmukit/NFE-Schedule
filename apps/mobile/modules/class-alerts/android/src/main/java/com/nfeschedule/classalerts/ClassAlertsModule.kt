package com.nfeschedule.classalerts

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** JS side: apps/mobile/modules/class-alerts/index.ts. */
class ClassAlertsModule : Module() {
  private val context: Context
    get() = appContext.reactContext?.applicationContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ClassAlerts")

    /** Saves the next days' classes and texts (JSON) and shows what is due now. */
    Function("set") { itemsJson: String, labelsJson: String ->
      ClassAlerts.save(context, itemsJson, labelsJson)
      ClassAlerts.refresh(context)
    }

    /** Removes every class card and the alarm (signed out, reminders off). */
    Function("clear") {
      ClassAlerts.clear(context)
    }
  }
}
