/**
 * Event model common implementation module
 * @module models/event
 * @see EventModel
 */

'use strict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'
import { DateTime } from 'luxon'

const CACHE_APPEND_SIZE_LIMIT = 1000
const DEFAULT_PAGE_SIZE = 100

const commonData = {
  access_cache: [],
  access_lastCount: 0,
  access_lastCursor: [],
  access_typeList: [],
  audit_cache: [],
  audit_lastCount: 0,
  audit_lastCursor: '',
  audit_typeList: [],
  accessPoints_list: [],
  notification_cache: [],
  notification_lastCount: 0,
  notification_lastCursor: '',
}

class EventModel {

  static get cache() { return commonData[`${this.TYPE}_cache`]  }
  static get last_count() { return commonData[`${this.TYPE}_lastCount`] }
  static get last_cursor() { return commonData[`${this.TYPE}_lastCursor`] }
  static get type_list() { return commonData[`${this.TYPE}_typeList`] }
  static get accessPoints_list() { return commonData[`accessPoints_list`] }

  static set cache(value) { commonData[`${this.TYPE}_cache`]  = value }
  static set last_count(value) { commonData[`${this.TYPE}_lastCount`] = value }
  static set last_cursor(value) { commonData[`${this.TYPE}_lastCursor`] = value }
  static set type_list(value) {commonData[`${this.TYPE}_typeList`] = value }
  static set accessPoints_list(value) {commonData[`accessPoints_list`] = value }

  /**
   * Get events count occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @return {Promise<number>}      promise with events count
   */
  static count(from, to) {
    return new Promise((resolve, reject) => {
      const req = { from: from.getTime() }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events/count`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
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

      const req = { from: from.getTime(), cursor: cursor || '', page_size: DEFAULT_PAGE_SIZE }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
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
  *
  *
  */
  static loadTypeList() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/${this.TYPE}_events/types`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(eventsTypeList => {
          this.type_list = eventsTypeList
          resolve(this.type_list);
        })
        .catch(err => reject(err))
    });
  }
  static loadAccessPointsList() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_points`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(accessPointsList => {
          this.accessPoints_list = accessPointsList
          resolve(this.accessPoints_list);
        })
        .catch(err => reject(err))
    });
  }

  /**
   * Clear events cache
   */
  static clearCache() {
    this.cache = []
  }

  static addToCache(event) {
    if (cache.length > CACHE_APPEND_SIZE_LIMIT - 1) {
      cache.pop()
    }
    this.cache.unshift(event)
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
    this.dateTime_ = new Date(parseInt(this.data_.timestamp, 10))
    this.dateTimeString_ = this.dateTime_.toLocaleString()
    const dt = DateTime.fromMillis(this.dateTime_.getTime())
    this.dateString_ = dt.toFormat('dd.MM.yyyy')
    this.timeString_ = dt.toFormat('HH:mm:ss')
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
  get reason() { return this.data_.reason}

  json() { return this.data_ }
}

export default EventModel
