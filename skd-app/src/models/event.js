/**
 * Event model common implementation module
 * @module models/event
 * @see EventModel
 */

import m from 'mithril'
import { DateTime, FixedOffsetZone } from 'luxon'
import Util from '../utils/util'
import AuthService from '../services/auth'

const CACHE_APPEND_SIZE_LIMIT = 1000
const DEFAULT_PAGE_SIZE = 300

const commonData = {
  access_cache: [],
  access_lastCount: 0,
  access_lastCursor: [],
  access_typeList: [],
  audit_cache: [],
  audit_lastCount: 0,
  audit_lastCursor: '',
  audit_typeList: [],
  notification_cache: [],
  notification_lastCount: 0,
  notification_lastCursor: '',
  notification_typeList: [],
}

class EventModel {
  static get cache() { return commonData[`${this.TYPE}_cache`] }

  static get last_count() { return commonData[`${this.TYPE}_lastCount`] }

  static get last_cursor() { return commonData[`${this.TYPE}_lastCursor`] }

  static get type_list() { return commonData[`${this.TYPE}_typeList`] }

  static get TYPE_FILTER_PROP() { return 'reason' }

  static set cache(value) { commonData[`${this.TYPE}_cache`] = value }

  static set last_count(value) { commonData[`${this.TYPE}_lastCount`] = value }

  static set last_cursor(value) { commonData[`${this.TYPE}_lastCursor`] = value }

  static set type_list(value) { commonData[`${this.TYPE}_typeList`] = value }

  /**
   * @param {number} size
   */
  static set page_size(size) { this.page_size_ = size }

  /**
   * Get events count occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @param  {'staff' | 'visitor'| undefined} userType - type of user: staff or visitor
   * @return {Promise<number>}      promise with events count
   */
  static count(from, to, userType) {
    return new Promise((resolve, reject) => {
      const req = { from: from.getTime() }
      if (to) { req.to = to.getTime() }
      if (userType) { req.user_type = userType }
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events/count`,
        data: req,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => { this.last_count = res.count; resolve(res.count) })
        .catch(err => reject(err))
    })
  }

  /**
   * Load events occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @param  {string} [cursor] - events search cursor
   * @return {Promise<EventModel[]>}      promise with search results
   */
  static find(from, to, cursor) {
    return new Promise((resolve, reject) => {
      if (!cursor) { this.cache = [] }

      const req = { from: from.getTime(), cursor: cursor || '', page_size: this.page_size_ || DEFAULT_PAGE_SIZE }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events`,
        data: req,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          const events = res.events.map(event => {
            const model = new this(event)
            this.cache.push(model)
            return model
          })
          this.last_cursor = res.cursor || ''
          resolve({ events, cursor: this.last_cursor })
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load events reasons list with descriptions
   * @return {Promise<object[]>} reasons with descriptions
   */
  static loadTypeList() {
    if (this.type_list.length) { return Promise.resolve(this.type_list) }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events/types`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(eventsTypeList => {
          this.type_list = this.transformTypeList(eventsTypeList)
          resolve(this.type_list)
        })
        .catch(err => reject(err))
    })
  }

  static transformTypeList(list) {
    return list
  }

  /**
   * Clear events cache
   */
  static clearCache() {
    this.cache = []
  }

  static addToCache(event) {
    if (this.constructor.cache.length > CACHE_APPEND_SIZE_LIMIT - 1) {
      this.constructor.cache.pop()
    }
    this.constructor.cache.unshift(event)
  }

  /**
   * Get cached events
   * @return {AuditEventModel[]} cached events array
   */
  static getCached() {
    return this.cache
  }

  constructor(data) {
    this.data_ = data
    const timestamp = Number.parseInt(this.data_.timestamp, 10)
    this.isIncorrectDateTime = timestamp > Date.now()

    this.dateTime_ = new Date(timestamp)
    this.dateTimeString_ = this.dateTime_.toLocaleString()

    const dt = DateTime.fromMillis(this.dateTime_.getTime())
    this.dateString_ = dt.toFormat('dd.MM.yyyy')
    this.timeString_ = dt.toFormat('HH:mm:ss')
    if (this.isIncorrectDateTime) {
      this.timeString_ = m('span.text-danger', `${this.timeString_} (Некорректное время)`)
      if (dt.toISODate() !== DateTime.local().toISODate()) {
        this.dateString_ = m('span.text-danger', `${this.dateString_} (Некорректая дата)`)
      }
    }

    if (this.data_.tz_offset !== undefined && this.data_.tz_offset !== dt.offset) {
      this.dateString_ += ` (локальная: ${dt.setZone(FixedOffsetZone.instance(this.data_.tz_offset)).toFormat('dd.MM.yyyy')})`
      this.timeString_ += ` (локальное: ${dt.setZone(FixedOffsetZone.instance(this.data_.tz_offset)).toFormat('HH:mm:ss')})`
    }
    this.page_size_ = DEFAULT_PAGE_SIZE

    this.humanType_ = this.data_.type || ''
    this.rowClass_ = ''
    this.textClass_ = ''
  }

  /** @type {string} */
  get uuid() { return this.data_.uuid }

  /** @type {number} */
  get timestamp() { return this.data_.timestamp }

  /** @type {string} */
  get type() { return this.humanType_ }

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

  /** @type {Date} */
  get date_time() { return this.dateTime_ }

  /** @type {string} */
  get reason() { return this.data_.reason }

  /** @type {string} */
  get type_reason() { return `${this.data_.type}:${this.data_.reason}` }

  /** @type {string} */
  get event_type() { return this.data_.type }

  /** @type {string} */
  get is_incorrect_date_time() { return this.isIncorrectDateTime }

  json() { return this.data_ }
}

export default EventModel
