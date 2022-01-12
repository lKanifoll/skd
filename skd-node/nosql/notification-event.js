const path = require('path')
const localized = require('../util/localization')
const EventModel = require(path.join(__dirname, './event'))
const localized = require(path.join(__dirname, '../util/localization' ))

class NotificationEventModel extends EventModel {
  static get TYPE() { return 'notification' }

  static get EVENTS_DESCRIPTION()  {
    return [
      { reason: '', type: 'INFO', description: localized.notificationEventAnnouncement },
      { reason: '', type: 'WARN', description: localized.notificationEventWarning },
      { reason: '', type: 'ALERT', description: localized.notificationEventAlert },
    ]
  }

  static get ERROR_CODES() {
    return [
      // HARDWARE
      { code: 1001, source_type: 'HARDWARE', description: localized.notificationEventBrokenDevice },
      { code: 1002, source_type: 'HARDWARE', description: localized.notificationEventOpeningController },
      { code: 1003, source_type: 'HARDWARE', description: localized.notificationEventOpeningModule },
      { code: 1004, source_type: 'HARDWARE', description: localized.notificationEventLostModule },

      // NETWORK
      { code: 2001, source_type: 'NETWORK', description: localized.notificationEventLostController },
      { code: 2002, source_type: 'NETWORK', description: localized.notificationEventMasterSyncError },
      { code: 2003, source_type: 'NETWORK', description: localized.notificationEventSlaveSyncError },
      { code: 2004, source_type: 'NETWORK', description: localized.notificationEventMasterSyncStopped },
      { code: 2005, source_type: 'NETWORK', description: localized.notificationEventSlaveSyncStopped },

      // SERVICE
      { code: 3001, source_type: 'SERVICE', description: localized.notificationEventControllerUpdateError },
      { code: 3002, source_type: 'SERVICE', description: localized.notificationEventOsdpUpdateError },
      { code: 3003, source_type: 'SERVICE', description: localized.notificationEventAutoTrigered },
      { code: 3004, source_type: 'SERVICE', description: localized.notificationEventPowerLossEmergency },

      // SECURITY VIOLATION
      { code: 5001, source_type: 'SECURITY', description: localized.notificationEventDoorHolding },
      { code: 5002, source_type: 'SECURITY', description: localized.notificationEventDoorBreacking },
      { code: 5003, source_type: 'SECURITY', description: localized.notificationEventAttemptSelectToken },
      { code: 5004, source_type: 'SECURITY', description: localized.notificationEventDuressAttempt },
      { code: 5005, source_type: 'SECURITY', description: localized.notificationEventUnauthorizedChangeMode },
      { code: 5006, source_type: 'SECURITY', description: localized.notificationEventUnauthorizedActivateAuto },
      { code: 5007, source_type: 'SECURITY', description: localized.notificationEventUserBlockedGatway  }
    ]
  }

  constructor(data) {
    if (data.error_code) { data.error_code = Number.parseInt(data.error_code, 10) }
    super(data)
  }
}

module.exports = NotificationEventModel
