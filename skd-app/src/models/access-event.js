'use strict'
import m from 'mithril'

const CACHE_APPEND_SIZE_LIMIT = 1000

let cache = []
let latestTime = new Date(0)

export default class AccessEventModel {
  static find(from, to) {
    cache = []
    latestTime = new Date(0)
    return m.request({ method: 'GET', url: `/api/v1/access_events`, data: { from: from.getTime(), to: to.getTime() } })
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
    return m.request({ method: 'GET', url: `/api/v1/access_events`, data: { from: from.getTime(), to: to.getTime() } })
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
    this.dateTime_ = new Date(parseInt(this.data_.timestamp))
    this.timeString_ = this.dateTime_.toLocaleString() + '-' + this.dateTime_.getMilliseconds().toString()
    this.checked_ = false
    this.humanType_ = this.data_.type
    this.rowClass_ = ''

    switch (this.data_.type) {
      case 'REQUEST': this.rowClass_ = 'table-light'; break
      case 'ALLOWED': this.rowClass_ = 'table-success'; break
      case 'FORBIDDEN': this.rowClass_ = 'table-danger'; break
      default: this.rowClass_ = 'table-light'
    }

    switch (this.data_.reason) {
      case 'ACCESS REQUEST': this.humanType_ = 'запрос доступа'; break
      case 'ACCESS POINT': this.humanType_ = 'доступ разрешён через личную ТП'; break
      case 'ACCESS PROFILE': this.humanType_ = 'доступ разрешён по профилю'; break
      case 'REQUEST TIMEOUT': this.humanType_ = 'доступ запрещён: достигнут таймаут запроса'; break
      case 'NO PROFILE': this.humanType_ = 'доступ запрещён: не назначен профиль'; break
      case 'APB': this.humanType_ = 'доступ запрещён: двойной проход'; break
      case 'NOT IN PROFILE': this.humanType_ = 'доступ запрещён: недостаточно прав'; break
      case 'NO SCHEDULE': this.humanType_ = 'доступ запрещён: нет расписания'; break
      case 'NOT IN SCHEDULE': this.humanType_ = 'доступ запрещён: вне расписания'; break
      case 'NO CARD USER': this.humanType_ = 'доступ запрещён: карта не привязана к пользователю'; break
      case 'UNKNOWN CARD': this.humanType_ = 'доступ запрещён: неизвестная карта'; break
      default: this.humanType_ = this.data_.reason
    }
  }

  createMoveDirection() {
    let direction = ''
    if (this.data_.from || this.data_.to) {
      if (this.data_.from) { direction += `${this.data_.from} ` }
      direction += '->'
      if (this.data_.to) { direction += ` ${this.data_.to}` }
    }

    return direction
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

  get access_point_name() { return this.data_.access_point_name + ` (${this.createMoveDirection()})` }

  get user_link() { return `/staff/${this.data_.user_uuid}` }

  get checked() { return this.checked_ }

  get author_name() {
    if (this.user_name) {
      return m('span', [
        m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name),
        m(`a[href=/cards/${this.data_.card_code}]`, { oncreate: m.route.link }, ` (карта #${this.data_.card_code})`)
      ])
    } else {
      return m('span', [
        m('span', 'неизвестно'),
        this.data_.reason === 'UNKNOWN CARD' ?
          m('span', ` (карта #${this.data_.card_code})`) :
          m(`a[href=/cards/${this.data_.card_code}]`, { oncreate: m.route.link }, ` (карта #${this.data_.card_code})`)
      ])
    }
  }

  get href() {
    return m(`a[href=/access_points]`, { oncreate: m.route.link }, this.access_point_name)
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
