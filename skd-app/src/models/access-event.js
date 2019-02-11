'use strict'
import m from 'mithril'

const CACHE_APPEND_SIZE_LIMIT = 1000

let cache = []
let latestTime = new Date(0)

export default class AccessEventModel {
  static find(from, to) {
    cache = []
    latestTime = new Date(0)
    return m.request({ method: 'GET', url: `/api/v1/access_events`, data: { from: Math.round(from/1000), to: Math.round(to/1000) } })
      .then(events => {
        cache = events.map(event => {
          const model = new AccessEventModel(event)
          if (latestTime < model.date_time) {
            latestTime = model.date_time
          }
          return model
        })
        return Promise.resolve(cache)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading access events: ${err}`))
      })
  }

  static findMore(from, to) {
    return m.request({ method: 'GET', url: `/api/v1/access_events`, data: { from: Math.round(from/1000), to: Math.round(to/1000) } })
      .then(events => {
        const models = events.map(event => new AccessEventModel(event))
        models.reverse().forEach(model => {
          if (latestTime < model.date_time) {
            latestTime = model.date_time
          }
          if (!cache.some(event => event.uuid === model.uuid)) {
            cache.unshift(model)
            while (cache.length > CACHE_APPEND_SIZE_LIMIT) {
              cache.pop()
            }
          }
        })
        return Promise.resolve(cache)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading access events: ${err}`))
      })
  }

  static clearCache() {
    cache = []
  }

  static getLatestCachedTime() {
    return new Date(latestTime)
  }

  static getCached() {
    return cache
  }

  constructor(data) {
    this.data_ = data
    this.dateTime_ = new Date(this.data_.timestamp*1000)
    this.timeString_ = this.dateTime_.toLocaleString()
    this.checked_ = false
    this.humanType_ = this.data_.type
    this.rowClass_ = ''

    switch (this.data_.type) {
      case 'ACCESS REQUEST': this.humanType_ = 'попытка доступа'; this.rowClass_ = 'table-light'; break
      case 'ACCESS GRANTED': this.humanType_ = 'доступ разрешён'; this.rowClass_ = 'table-success'; break
      case 'ACCESS DENIED': this.humanType_ = 'доступ запрещён'; this.rowClass_ = 'table-danger'; break
    }
  }

  get uuid() { return this.data_.uuid }

  get timestamp() { return this.data_.timestamp }

  get type() { return this.humanType_ }

  get row_class() { return this.rowClass_ }

  get time_string() { return this.timeString_ }

  get date_time() { return this.dateTime_ }

  get user_uuid() { return this.data_.user_uuid }

  get user_name() { return this.data_.user_name }

  get access_point_uuid() { return this.data_.access_point_uuid }

  get access_point_name() { return this.data_.access_point_name }

  get user_link() { return `/${this.data_.user_type}/${this.data_.user_uuid}` }

  get checked() { return this.checked_ }

  get author_name() { return m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name) }

  get href() {
    return m(`a[href=/access_point/${this.access_point_uuid}]`, { oncreate: m.route.link }, this.access_point_name)
    // if (this.data_.user_type === 'staff') {
    //   return m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name)
    // } else {
    // }
  }

  set checked(value) { this.checked_ = value }

  delete() {
    cache = cache.filter(event => event.uuid !== this.uuid)
    return m.request({ method: 'DELETE', url: `/api/v1/access_events/${this.uuid}` })
      .then(() => {
        cache = cache.filter(event => event.uuid !== this.uuid)
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error deleting event ${this.uuid}: ${err}`))
      })
  }
}
