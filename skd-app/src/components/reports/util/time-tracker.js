import { DateTime, FixedOffsetZone, LocalZone } from 'luxon'
import StaffModel from '../../../models/staff'
import DirectionFilter from './direction-filter'

export default class TimeTracker {
  constructor(options) {
    this.config_ = options.config
    this.onlyExecuted_ = options.onlyExecuted || false
    this.staff_ = options.staff || {}
    this.staffPreloaded_ = !!options.staff
    this.staffCache_ = {}

    if (this.config_) {
      this.classifyDirection_ = DirectionFilter.getClassificationFunc(this.config_.inner_zones, this.config_.outer_zones)
    }
  }

  async handleAccess(event, fMode = false) { // flag fMode is true - no check config zone, false - check config zone, default - false
    if (!event.user_uuid) { return }
    if (this.onlyExecuted_ && event.event_type !== 'EXECUTED') { return }

    // Zones filter
    if (this.config_ && !this.classifyDirection_(event, this.config_.inner_zones, this.config_.outer_zones) && !fMode) { return }

    // Staff filter
    if (!this.staffPreloaded_ && this.config_ && this.config_.staff_filter.length) {
      let empl = this.staffCache_[event.user_uuid]
      if (!empl) {
        empl = await StaffModel.load(event.user_uuid)
        this.staffCache_[empl.uuid] = empl
        empl.fits = this.config_.staff_filter.every(item => {
          const emplValue = empl.getProperty(item.prop_name)
          return item.prop_values.some(value => emplValue === value)
        })
      }

      if (!empl.fits) { return }
    }

    let ctx = this.staff_[event.user_uuid]
    if (ctx) {
      const dt = DateTime.fromMillis(event.timestamp, { zone: event.tz_offset ? FixedOffsetZone.instance(event.tz_offset) : LocalZone.instance })
      if (!dt.isValid) { return }
      ++ctx.count
      const day = dt.toFormat('dd.MM.yyyy')
      const dayData = ctx.track[day]
      if (!dayData) {
        ctx.track[day] = { first: dt, last: dt }
        if (!ctx.track[day].passages) {
          ctx.track[day].passages = []
        }
        ctx.track[day].passages.push({
          type: this.classifyDirection_(event, this.config_.inner_zones, this.config_.outer_zones),
          time: dt,
          from: event.from,
          to: event.to
        })
      } else {
        if (dt < dayData.first) { dayData.first = dt }
        if (!dayData.passages) {
          dayData.passages = []
        }
        dayData.passages.push({
          type: this.classifyDirection_(event, this.config_.inner_zones, this.config_.outer_zones),
          time: dt,
          from: event.from,
          to: event.to
        })
      }
    } else if (!this.staffPreloaded_) {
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
