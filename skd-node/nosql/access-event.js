/**
 * AccessEvent model implementation
 * @module nosql/event
 * @see AccessEventModel
 */

const path = require('path')
const EventModel = require(path.join(__dirname, './event'))
const localized = require(path.join(__dirname, '../util/localization' ))

/**
 * @class AccessEventModel represents access event model
 * @extends EventModel
 * @alias AccessEventModel
 */
class AccessEventModel extends EventModel
{

  static get EVENTS_DESCRIPTION() {
    return [
      { reason: 'ACCESS REQUEST', type: 'REQUEST', description: localized.accessEventRequestAccess },
      { reason: 'BUTTON PRESSED', type: 'REQUEST', description: localized.accessEventRequestButton },
      { reason: 'REMOTE BUTTON PRESSED', type: 'REQUEST', description: localized.accessEventRequestRemoteButton },

      { reason: 'ACCESS POINT', type: 'ALLOWED', description: localized.accessEventPersonalPoint },
      { reason: 'ACCESS PROFILE', type: 'ALLOWED', description: localized.accessEventProfile },
      { reason: 'PIN CODE', type: 'ALLOWED', description: localized.accessEventAllowedPincode },
      { reason: 'BUTTON PRESSED', type: 'ALLOWED', description: localized.accessEventAllowedButton },
      { reason: 'REMOTE BUTTON PRESSED', type: 'ALLOWED', description: localized.accessEventAllowedRemoteButton },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'ALLOWED', description: localized.accessEventAllowedUnlock },
      { reason: 'DURESS PIN CODE', type: 'ALLOWED', description: localized.accessEventAllowedPincodeUnderDuress },
      { reason: 'TEMPORARY ACCESS', type: 'ALLOWED', description: localized.accessEventAllowedTempPass},
      { reason: 'EXTERNAL RESOLUTION', type: 'ALLOWED', description: localized.accessEventAllowedExternal },

      { reason: 'ACCESS POINT', type: 'EXECUTED', description: localized.accessEventExecutedPersonalPoint },
      { reason: 'ACCESS PROFILE', type: 'EXECUTED', description: localized.accessEventExecutedProfile },
      { reason: 'PIN CODE', type: 'EXECUTED', description: localized.accessEventExecutedPincode },
      { reason: 'BUTTON PRESSED', type: 'EXECUTED', description: localized.accessEventExecutedButton },
      { reason: 'REMOTE BUTTON PRESSED', type: 'EXECUTED', description: localized.accessEventExecutedRemoteButton },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'EXECUTED', description: localized.accessEventExecutedUnlockPoint },
      { reason: 'DURESS PIN CODE', type: 'EXECUTED', description: localized.accessEventExecutedPincodeUderDuress },
      { reason: 'TEMPORARY ACCESS', type: 'EXECUTED', description: localized.accessEventExecutedTempCard },
      { reason: 'EXTERNAL RESOLUTION', type: 'EXECUTED', description: localized.accessEventExecutedExternal },

      { reason: 'ACCESS POINT', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyPersonalPoint },
      { reason: 'ACCESS PROFILE', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyProfile },
      { reason: 'PIN CODE', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyPincode },
      { reason: 'BUTTON PRESSED', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyButton },
      { reason: 'REMOTE BUTTON PRESSED', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyRemoteButton },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyUnlockPoint },
      { reason: 'DURESS PIN CODE', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyPincodeUnderDuress },
      { reason: 'TEMPORARY ACCESS', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyTempCard },
      { reason: 'EXTERNAL RESOLUTION', type: 'PARTIALLY EXECUTED', description: localized.accessEventPartiallyExternal },

      { reason: 'ACCESS POINT', type: 'UNEXECUTED', description: localized.accessEventUnexecutedPersonalPoint },
      { reason: 'ACCESS PROFILE', type: 'UNEXECUTED', description: localized.accessEventUnexecutedProfile },
      { reason: 'PIN CODE', type: 'UNEXECUTED', description: localized.accessEventUnexecutedPincode },
      { reason: 'BUTTON PRESSED', type: 'UNEXECUTED', description: localized.accessEventUnexecutedButton },
      { reason: 'REMOTE BUTTON PRESSED', type: 'UNEXECUTED', description: localized.accessEventUnexecutedRemoteButton },
      { reason: 'ACCESS POINT UNBLOCKED', type: 'UNEXECUTED', description: localized.accessEventUnexecutedUnlockPoint },
      { reason: 'DURESS PIN CODE', type: 'UNEXECUTED', description: localized.accessEventUnexecutedPincodeUnderDuress },
      { reason: 'EXTERNAL RESOLUTION', type: 'UNEXECUTED', description: localized.accessEventUnexecutedExternal },

      { reason: 'BY SECURITY', type: 'FORBIDDEN', description: localized.accessEventForbiddenGuard },
      { reason: 'BANNED', type: 'FORBIDDEN', description: localized.accessEventForbiddenUserBlock },
      { reason: 'NO ACCESS POINT', type: 'FORBIDDEN', description: localized.accessEventForbiddenIdentifyPoint },
      { reason: 'REQUEST TIMEOUT', type: 'FORBIDDEN', description: localized.accessEventForbiddenLongProccessing },
      { reason: 'NO PROFILE', type: 'FORBIDDEN', description: localized.accessEventForbiddenLackProfile },
      { reason: 'APB', type: 'FORBIDDEN', description: localized.accessEventForbiddenViolationZoneControl },
      { reason: 'NOT IN PROFILE', type: 'FORBIDDEN', description: localized.accessEventForbiddenLackRights },
      { reason: 'NO SCHEDULE', type: 'FORBIDDEN', description: localized.accessEventForbiddenLackSchedule },
      { reason: 'NOT IN SCHEDULE', type: 'FORBIDDEN', description: localized.accessEventForbiddenOutOfSchedule },
      { reason: 'NO CARD USER', type: 'FORBIDDEN', description: localized.accessEventForbiddenDeniedCard },
      { reason: 'UNKNOWN CARD', type: 'FORBIDDEN', description: localized.accessEventForbiddenUnknownCard },
      { reason: 'LOW CARD PRIVILEGE', type: 'FORBIDDEN', description: localized.accessEventForbiddenLowCardPriveleges },
      { reason: 'CARD EXPIRED', type: 'FORBIDDEN', description: localized.accessEventForbiddenCardExpiration },
      { reason: 'WRONG PIN CODE', type: 'FORBIDDEN', description: localized.accessEventForbiddenInvalidPincode },
      { reason: 'ACCESS POINT BLOCKED', type: 'FORBIDDEN', description: localized.accessEventForbiddenPointBlocked },
      { reason: 'ACCESS POINT SIDE BLOCKED', type: 'FORBIDDEN', description: localized.accessEventForbiddenPointPartiallyBlocked },
      { reason: 'DISPOSABLE CARDS FORBIDDEN', type: 'FORBIDDEN', description: localized.accessEventForbiddenTemporyCardDenied },
      { reason: 'DURESS PIN CODE', type: 'FORBIDDEN', description: localized.accessEventForbiddenPincodeUnderDuress },
      { reason: 'INSUFFICIENT MULTIPLICITY', type: 'FORBIDDEN', description: localized.accessEventForbiddenInsufficientPass },
      { reason: 'ACCESS POINT GUARDED', type: 'FORBIDDEN', description: localized.accessEventForbiddenPointArmed },
      { reason: 'EXTERNAL RESOLUTION', type: 'FORBIDDEN', description: localized.accessEventForbiddenExternalSystem },
      { reason: 'EXTERNAL RESOLUTION TIMEOUT', type: 'FORBIDDEN', description: localized.accessEventForbiddenExternalSystemTimeout },
      { reason: 'AMBIGUOUS IDENTIFIER', type: 'FORBIDDEN', description: localized.accessEventForbiddenImpossibleIdentifyUser },
      { reason: 'USER MISMATCH', type: 'FORBIDDEN', description: localized.accessEventForbiddenUserMismatch },
      { reason: 'MANTRAP BUSY', type: 'FORBIDDEN', description: localized.accessEventForbiddenGatewayBusy },
      { reason: 'UNKNOWN CAR NUMBER', type: 'FORBIDDEN', description: localized.accessEventForbiddenUnknownLicensePlate },
    ]
  }

  static get TYPE() { return 'access' }

  constructor(params) {
    super(params)
    if (this.data_.card_privilege) { this.data_.card_privilege = Number.parseInt(this.data_.card_privilege, 10) }
    if (this.data_.access_point_privilege) { this.data_.access_point_privilege = Number.parseInt(this.data_.access_point_privilege, 10) }
    if (this.data_.request_ts) { this.data_.request_ts = Number.parseInt(this.data_.request_ts, 10) }
    if (this.data_.response_ts) { this.data_.response_ts = Number.parseInt(this.data_.response_ts, 10) }
  }
}

module.exports = AccessEventModel
