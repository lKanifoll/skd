'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'
import { DateTime } from 'luxon'

export default class ScheduleModel {
  static loadAll() {
    return m.request({ method: 'GET', url: '/v1/schedules' })
      .then(schedules => {
        return Promise.resolve(schedules.map(data => new ScheduleModel(data)))
      })
      .catch(err => {
        return Promise.reject(new Error(`Error getting schedules: ${err}`))
      })
  }

  static loadById(uuid) {
    return m.request({ method: 'GET', url: `/v1/schedules/${uuid}` })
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

      this.data_.calendar = {}
      let date = DateTime.local(DateTime.local().year)
      const currentYear = date.year
      while (date.year === currentYear) {
        if (date.weekday === 6 || date.weekday === 7) {
          this.data_.calendar[`${date.day}.${date.month}`] = '0'
        } else {
          this.data_.calendar[`${date.day}.${date.month}`] = '1'
        }
        date = date.plus({ days: 1 })
      }

      this.data_.intervals = []
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get calendar() { return this.data_.calendar }

  set name(value) { return this.data_.name = value }

  create() {
    return m.request({ method: 'POST', url: '/v1/schedules', data: this.data_ })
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
    return m.request({ method: 'PUT', url: `/v1/schedules/${this.uuid}`, data: this.data_ })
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
}
