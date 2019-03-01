'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import { DateTime } from 'luxon'

export default class ScheduleModel {
  static loadAll() {
    return m.request({ method: 'GET', url: '/api/v1/schedules' })
      .then(schedules => {
        return Promise.resolve(schedules.map(data => new ScheduleModel(data)))
      })
      .catch(err => {
        return Promise.reject(new Error(`Error getting schedules: ${err}`))
      })
  }

  static loadById(uuid) {
    return m.request({ method: 'GET', url: `/api/v1/schedules/${uuid}` })
      .then(data => {
        return Promise.resolve(new ScheduleModel(data))
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading schedule ${uuid}: ${err}`))
      })
  }

  constructor(data) {
    this.data_ = {}
    if (data) {
      this.data_ = data
    } else {
      this.data_.uuid = genUuid()
      this.data_.name = null

      this.data_.calendars = []
      const now = DateTime.local()
      const years = [now.year, now.year + 1, now.year + 2]

      years.forEach(year => {
        const calendar = {}
        let date = DateTime.local(year)
        while (date.year === year) {
          calendar[`${date.day}.${date.month}`] = '1'
          date = date.plus({ days: 1 })
        }
        this.data_.calendars.push({ year: year, calendar: calendar })
      })

      this.data_.intervals = [{ from: '9:00', to: '17:00' }]
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get years() { return this.data_.calendars.map(calendar => calendar.year) }
  get intervals() { return this.data_.intervals }

  set name(value) { return this.data_.name = value }

  getCalendar(year) { return this.data_.calendars.find(calendar => calendar.year === year).calendar }

  removeInterval(index) { this.data_.intervals = this.data_.intervals.filter((_inteval, idx) => idx !== index) }

  create() {
    return m.request({ method: 'POST', url: '/api/v1/schedules', data: this.data_ })
      .then(data => {
        if (data.success) {
          return Promise.resolve()
        } else {
          return Promise.reject(new Error(`Error creating new schedule: ${data.message}`))
        }
      })
      .catch(err => {
        return Promise.reject(new Error(`Error creating new schedule: ${err}`))
      })
  }

  save() {
    return m.request({ method: 'PUT', url: `/api/v1/schedules/${this.uuid}`, data: this.data_ })
      .then(data => {
        if (data.success) {
          return Promise.resolve()
        } else {
          return Promise.reject(new Error(`Error saving ${this.name}: ${data.message}`))
        }
      })
      .catch(err => {
        return Promise.reject(new Error(`Error saving ${this.name}: ${err}`))
      })
  }

  delete() {
    return m.request({ method: 'DELETE', url: `/api/v1/schedules/${this.uuid}`})
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error saving ${this.name}: ${err}`))
      })
  }
}
