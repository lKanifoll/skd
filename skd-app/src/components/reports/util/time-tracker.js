'use strict'
import StaffModel from '../../../models/staff'
import { DateTime, FixedOffsetZone, LocalZone } from 'luxon'

export default class TimeTracker {
  constructor(onlyExecuted = false) {
    this.onlyExecuted_ = onlyExecuted
    this.staff_ = {}
  }

  async handleAccess(event) {
    if (!event.user_uuid) { return }
    if (this.onlyExecuted_ && event.event_type !== 'EXECUTED') { return }

    let ctx = this.staff_[event.user_uuid]
    if (ctx) {
      const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
      if (!dt.isValid) { return }
      ++ctx.count
      const day = dt.toFormat('dd.MM.yyyy')
      const dayData = ctx.track[day]
      if (!dayData) {
        ctx.track[day] = { first: dt, last: dt }
      } else {
        if (dt < dayData.first) { dayData.first = dt }
      }
    } else {
      ctx = { employee: await StaffModel.load(event.user_uuid), track: {}, count: 1 }
      const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
      ctx.track[dt.toFormat('dd.MM.yyyy')] = { first: dt, last: dt }
      this.staff_[event.user_uuid] = ctx
    }
  }

  getTracks() {
    return this.staff_
  }
}
