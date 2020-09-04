/**
 * Schedule model module
 * @module models/schedule
 * @see ScheduleModel
 */

'use strict'
import BasicModel from './basic-model'
import { v1 as genUuid } from 'uuid'
import { DateTime } from 'luxon'

/**
 * @class ScheduleModel represents schedule
 * @extends BasicModel
 * @alias ScheduleModel
 */
class ScheduleModel extends BasicModel {

  /**
   * Model API base path
   * @readonly
   * @type {String}
   */
  static get API_PATH() { return '/api/v1/schedules' }

  fillYears(year) {
    const calendar = {}
    let date = DateTime.local(year)
    while (date.year === year) {
      calendar[`${date.day}.${date.month}`] = '1'
      date = date.plus({ days: 1 })
    }
    this.data_.calendars.push({ year: year, calendar: calendar })
  }

  constructor(data) {
    super(data)
    const now = DateTime.local();
    this.data_ = {}
    if (data) {
      this.data_ = data;
      if (this.data_.calendars[0].year < now.year) {
        let diff = now.year - this.data_.calendars[0].year;
        if (diff > 2) {
          for (let i = 0; i <= 2; i++) {
            this.fillYears(now.year + i);
          }
        } else {
          for (let i = 1; i <= diff; i++) {
            this.fillYears(this.data_.calendars[2].year + i);
          }
        }
        if (!this.data_.access_intervals) {
          this.data_.access_intervals = {
            '0': [],
            '1': [{ from: '9:00', to: '17:00' }],
            '2': [{ from: '9:00', to: '16:00' }],
            '3': []
          }
        }
      }
    } else {
      this.data_.uuid = genUuid()
      this.data_.name = null

      this.data_.calendars = []
      // const now = DateTime.local()
      const years = [now.year, now.year + 1, now.year + 2]

      years.forEach(year => this.fillYears(year))

      this.data_.access_intervals = {
        '0': [],
        '1': [{ from: '9:00', to: '17:00' }],
        '2': [{ from: '9:00', to: '16:00' }],
        '3': []
      }
    }
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {string} */
  get name() { return this.data_.name }
  /** @type {ScheduleModel.Calendar[]} */
  get years() { return this.data_.calendars.map(calendar => calendar.year) }
  get access_intervals() { return this.data_.access_intervals }

  /** @type {string} */
  set name(value) { this.data_.name = value }

  getFirstYear() {return this.data_.calendars[0].year ? this.data_.calendars[0].year : NaN; }

  getCalendar(year) {return this.data_.calendars.find(calendar => calendar.year === year).calendar }

  shiftYearsLater() {
    this.data_.calendars.shift()
    const cal = { year: this.data_.calendars[1].year + 1 }
    cal.calendar = {}
    let date = DateTime.local(cal.year)
    while (date.year === cal.year) {
      cal[`${date.day}.${date.month}`] = '1'
      date = date.plus({ days: 1 })
    }
    this.data_.calendars.push(cal)
  }

  shiftYearsEarlier() {
    this.data_.calendars.pop()
    const cal = { year: this.data_.calendars[0].year - 1 }
    cal.calendar = {}
    let date = DateTime.local(cal.year)
    while (date.year === cal.year) {
      cal[`${date.day}.${date.month}`] = '1'
      date = date.plus({ days: 1 })
    }
    this.data_.calendars.unshift(cal)
  }

  removeInterval(dayType, index) {
    this.data_.access_intervals[dayType.toString()] = this.data_.access_intervals[dayType.toString()].filter((_inteval, idx) => idx !== index)
  }

  verificationCalendars() {
    if (this.data_.calendars.length > 3) {
      let diff = this.data_.calendars.length - 3;
      this.data_.calendars.splice(0, diff);
    }
  }

  /**
   * Save schedule parameters on server
   * @return {Promise} empty promise
   */
  async save() {
    this.verificationCalendars()
    await super.save()
  }
}

export default ScheduleModel
