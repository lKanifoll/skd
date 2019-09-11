/**
 * Access event model module
 * @module models/access-event
 * @see AccessEventModel
 */

'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'
import { DateTime } from 'luxon'

const CACHE_APPEND_SIZE_LIMIT = 1000
const DEFAULT_PAGE_SIZE = 100

let cache = []
let latestTime = new Date(0)

/**
 * @class AccessEventModel represents access event model
 * @alias AccessEventModel
 */
class AccessEventModel {

  /**
   * Get access count events occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @return {Promise<AccessEventModel[]>}      promise with found events array
   */
  static count(from, to) {
    return new Promise((resolve, reject) => {
      const req = { from: from.getTime() }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/access_events/count`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(res => resolve(res.count))
      .catch(err => reject(err))
    })
  }

  /**
   * Load access events occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @param  {string} [cursor] - events search cursor
   * @return {Promise<AccessEventModel[]>}      promise with found events array
   */
  static find(from, to, cursor) {
    return new Promise((resolve, reject) => {
      cache = []
      latestTime = new Date(0)

      const req = { from: from.getTime(), page_size: DEFAULT_PAGE_SIZE, cursor: cursor || '' }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/access_events`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          const events = res.events.map(event => {
            const model = new AccessEventModel(event)
            if (latestTime < model.date_time) {
              latestTime = model.date_time
            }
            cache.push(model)
            return model
          })
          resolve({ events, cursor: res.cursor || '' })
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load events and add then to already cached
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @return {Promise<AuditEventModel[]>}      promise with newly found and cached events
   */
  static findMore(from, to) {
    return new Promise((resolve, reject) => {
      const req = { from: from.getTime() }
      if (to) { req.to = to.getTime() }

      m.request({
        method: 'GET',
        url: `/api/v1/access_events`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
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
        resolve(cache)
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Clear events cache
   */
  static clearCache() {
    cache = []
  }

  static addToCache(event) {
    if (cache.length > CACHE_APPEND_SIZE_LIMIT - 1) {
      cache.pop()
    }
    cache.unshift(event)
  }

  /**
   * Get latest event time
   * @return {Date} latest event time
   */
  static getLatestCachedTime() {
    return new Date(latestTime)
  }

  /**
   * Get cached events
   * @return {AuditEventModel[]} cached events array
   */
  static getCached() {
    return cache
  }

  /**
   * Create new event model instance from event raw data
   * @param {object} data - event raw data
   */
  constructor(data) {
    this.data_ = data
    this.dateTime_ = new Date(parseInt(this.data_.timestamp))
    this.dateTimeString_ = this.dateTime_.toLocaleString() + '-' + this.dateTime_.getMilliseconds().toString()
    const dt = DateTime.fromMillis(this.dateTime_.getTime())
    this.dateString_ = dt.toFormat('dd.MM.yyyy')
    this.timeString_ = dt.toFormat('HH:mm:ss-SSS')
    this.checked_ = false
    this.humanType_ = this.data_.reason
    this.eventClass_ = this.data_.type
    this.rowClass_ = ''
    this.textClass_ = ''

    switch (this.data_.type) {
      case 'REQUEST': this.rowClass_ = 'table-primary'; this.textClass_ = 'text-primary'; this.eventClass_ = 'Запрос'; break
      case 'ALLOWED': this.rowClass_ = 'table-success'; this.textClass_ = 'text-success'; this.eventClass_ = 'Разрешено'; break
      case 'FORBIDDEN': this.rowClass_ = 'table-danger'; this.textClass_ = 'text-danger'; this.eventClass_ = 'Запрещено'; break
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
      case 'LOW CARD PRIVILEGE': this.humanType_ = 'доступ запрещён: низкий уровень привилегий карты'; break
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

  /** @type {string} */
  get uuid() { return this.data_.uuid }
  /** @type {number} */
  get timestamp() { return this.data_.timestamp }
  /** @type {string} */
  get type() { return this.humanType_ }
  /** @type {string} */
  get reason() { return this.data_.reason }
  /** @type {number} */
  get card_code() { return this.data_.card_code }
  /** @type {string} */
  get event_class() { return this.eventClass_ }
  /** @type {string} */
  get row_class() { return this.rowClass_ }
  /** @type {string} */
  get text_class() { return this.textClass_ }
  /** @type {string} */
  get date_time_string() { return this.dateTimeString_ }
  /** @type {string} */
  get time_string() { return this.timeString_ }
  /** @type {string} */
  get date_string() { return this.dateString_ }
  /** @type {string} */
  get date_time() { return this.dateTime_ }
  /** @type {string} */
  get user_uuid() { return this.data_.user_uuid }
  /** @type {string} */
  get user_name() { return this.data_.user_name }
  /** @type {string} */
  get access_point_uuid() { return this.data_.access_point_uuid }
  /** @type {string} */
  get access_point_name() { return this.data_.access_point_name + ` (${this.createMoveDirection()})` }
  /** @type {string} */
  get user_link() { return `/staff/${this.data_.user_uuid}` }
  /** @type {boolean} */
  get checked() { return this.checked_ }
  /** @type {string} */
  get author_link() {
    if (this.user_name) {
      return m('span', [
        m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name),
        m(`a[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, ` (карта #${this.data_.card_code})`)
      ])
    } else {
      return m('span', [
        m('span', 'неизвестно'),
        this.data_.reason === 'UNKNOWN CARD' ?
          m('span', ` (карта #${this.data_.card_code})`) :
          m(`a[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, ` (карта #${this.data_.card_code})`)
      ])
    }
  }
  /** @type {object} */
  get href() { return m(`a[href=/skd/access_points]`, { oncreate: m.route.link }, this.access_point_name) }
  /** @type {object} */
  get staff_link() {
    return m(`a[href=${this.user_link}]`, { oncreate: m.route.link }, this.user_name)
  }
  get card_link() {
    return this.data_.reason === 'UNKNOWN CARD' ?
      m('span', this.data_.card_code) :
      m(`a[href=/card/${this.data_.card_code}]`, { oncreate: m.route.link }, this.data_.card_code)
  }
  /** @type {object} */
  get description_map() {
    return {
      'Время': 'time_string',
      'Дата': 'date_string',
      'Куда': 'href',
      'Сотрудник': 'staff_link',
      'По карте': 'card_link'
    }
  }

  /** @type {boolean} */
  set checked(value) { this.checked_ = value }

  /**
   * Delete event from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/access_events/${this.uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          cache = cache.filter(event => event.uuid !== this.uuid)
          resolve()
        })
        .catch(err => reject(err))
    })
  }
}

export default AccessEventModel
