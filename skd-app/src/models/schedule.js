/**
 * Schedule model module
 * @module models/schedule
 * @see ScheduleModel
 */

'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import { DateTime } from 'luxon'
import Util from '../util'
import AuthService from '../services/auth'

/**
 * @class ScheduleModel represents schedule
 * @alias ScheduleModel
 */
class ScheduleModel {

  /**
   * Load all schedules from server
   * @return {Promise<ScheduleModel[]>} promise with schedule model instances array
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/schedules',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(schedules => resolve(schedules.map(data => new ScheduleModel(data))))
      .catch(err => reject(err))
    })
  }

  /**
   * Load schedule with specified UUID from server
   * @param  {string} uuid - schedule UUID
   * @return {Promise<Schedule>}      promise with loaded schedule
   */
  static loadById(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/schedules/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(new ScheduleModel(data)))
      .catch(err => reject(err))
    })
  }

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
    const now = DateTime.local();
    this.data_ = {}
    if (data) {
      this.data_ = data;
      if (this.data_.calendars[0].year < now.year) {
        let diff = now.year - this.data_.calendars[0].year;
        if (diff > 2) {
          for (var i = 0; i <= 2; i++) {
            this.fillYears(now.year + i);
          }
        } else {
          for (var i = 1; i <= diff; i++) {
            this.fillYears(this.data_.calendars[2].year + i);
          }
        }
        this.data_.access_intervals = {
          '0': [],
          '1': [{ from: '9:00', to: '17:00' }],
          '2': [{ from: '9:00', to: '16:00' }],
          '3': []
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
  set name(value) { return this.data_.name = value }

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
   * Create new schedule on server
   * @return {Promise} empty promise
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/schedules',
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
       })
       .then(() => resolve())
       .catch(err => reject(err))
    })
  }

  /**
   * Save schedule parameters on server
   * @return {Promise} empty promise
   */
  save() {
    this.verificationCalendars()
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/schedules/${this.uuid}`,
        data: this.data_,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }

  /**
   * Delete schedule from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/schedules/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => resolve())
      .catch(err => reject(err))
    })
  }
}

export default ScheduleModel
