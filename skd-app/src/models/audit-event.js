/**
 * Audit event model module
 * @module models/audit-event
 * @see AuditEventModel
 */

'use-stict'
import m from 'mithril'
import Util from '../util'
import AuthService from '../services/auth'
import { DateTime } from 'luxon'

const CACHE_APPEND_SIZE_LIMIT = 1000

let cache = []
let latestTime = new Date(0)

/**
 * @class AuditEventModel represents audit event model
 * @alias AuditEventModel
 */
class AuditEventModel {

  /**
   * @typedef AuditEventModel.EventParameters
   * @type {object}
   * @property {string} uuid        - event UUID
   * @property {number} timestamp   - event occurance timestamp in milliseconds
   * @property {string} type        - event type
   * @property {string} object_id   - event object id
   * @property {string} object_name - event object short description
   * @property {string} object_type - event object api path (type)
   * @property {string} author_id   - event author id
   * @property {string} author_name - event author short description
   */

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
         url: `/api/v1/audit_events/count`,
         data: req,
         headers: { 'Authorization': `Bearer ${AuthService.token}` },
         extract: Util.extractor
       })
       .then(res => resolve(res.count))
       .catch(err => reject(err))
     })
   }

  /**
   * Load audit events occured in time interval (clears cache)
   * @param  {Date} from - time to get events from (inclusive)
   * @param  {Date} [to] - time to get events to (inclusive)
   * @param  {string} [cursor] - events search cursor
   * @return {Promise<AuditEventModel[]>}      promise with found events array
   */
  static find(from, to, cursor) {
    return new Promise((resolve, reject) => {
      cache = []
      latestTime = new Date(0)

      const req = { from: from.getTime(), cursor: cursor || '' }
      if (to) { req.to = to.getTime() }
      m.request({
        method: 'GET',
        url: `/api/v1/audit_events`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          const events = res.forEach(event => {
            const model = new AuditEventModel(event)
            if (latestTime < model.date_time) {
              latestTime = model.date_time
            }
            cache.push(model)
          })
          resolve({ events, cursor: res.cursor || '' })
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Load events and add then to already cached
   * @param  {Date} from       - time to get events from (inclusive)
   * @param  {Date} [to]       - time to get events to (inclusive)
   * @param  {integer} [limit] - max returned events limit
   * @return {Promise<AuditEventModel[]>}      promise with newly found and cached events
   */
  static findMore(from, to, limit) {
    return new Promise((resolve, reject) => {
      const req = { from: from.getTime() }
      if (to) { req.to = to.getTime() }
      if (limit) { req.limit = limit }

      m.request({
        method: 'GET',
        url: `/api/v1/audit_events`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(events => {
        const models = events.map(event => new AuditEventModel(event))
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
   * Create new audit event model instance
   * @param {AuditEventModel.EventParameters} data - audit event parameters
   */
  constructor(data) {
    this.data_ = data
    this.dateTime_ = new Date(parseInt(this.data_.timestamp, 10))
    this.dateTimeString_ = this.dateTime_.toLocaleString() + '-' + this.dateTime_.getMilliseconds()
    const dt = DateTime.fromMillis(this.dateTime_.getTime())
    this.dateString_ = dt.toFormat('dd.MM.yyyy')
    this.timeString_ = dt.toFormat('HH:mm:ss-SSS')
    this.checked_ = false
    this.humanType_ = this.data_.type
    this.rowClass_ = ''
    this.textClass_ = ''

    switch (this.data_.reason) {
      case 'CREATE':
        this.humanType_ = 'создание'
        this.rowClass_ = 'table-success'
        this.textClass_ = 'text-success'
        break
      case 'MODIFY_DATA':
        this.humanType_ = 'редактирование данных'
        this.rowClass_ = 'table-light'
        break
      case 'MODIFY_TOKEN':
        this.humanType_ = 'редактирование прав доступа'
        this.rowClass_ = 'table-warning'
        this.textClass_ = 'text-warning'
        break
      case 'DELETE':
        this.humanType_ = 'удаление'
        this.rowClass_ = 'table-danger'
        this.textClass_ = 'text-danger'
        break
      default: this.rowClass_ = 'table-light'
    }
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
  get object_id() { return this.data_.object_id }
  /** @type {string} */
  get object_name() { return this.data_.object_name }
  /** @type {string} */
  get author_name() { return this.data_.author_name }
  /** @type {object} */
  get author_link() { return m('a', { href: '/skd/auth_users', oncreate: m.route.link }, this.author_name) }
  /** @type {string} */
  get object_link() { return `/${this.data_.object_type}/${this.data_.object_id}` }
  /** @type {boolean} */
  get checked() { return this.checked_ }
  /** @type {object} */
  get href() {
    if (this.data_.type === 'DELETE') {
      return this.object_name
    }

    switch(this.data_.object_type) {
      case 'devices':
        return m('a', { href: '/skd/device_list', oncreate: m.route.link }, this.object_name)
      case 'access_points':
        return m('a', { href: '/skd/access_points', oncreate: m.route.link }, this.object_name)
      case 'access_profiles':
        return m('a', { href: '/admin/access_profiles', oncreate: m.route.link }, this.object_name)
      case 'auth_users':
        return m('a', { href: '/skd/auth_users', oncreate: m.route.link }, this.object_name)
      default:
        return m(`a[href=${this.object_link}]`, { oncreate: m.route.link }, this.object_name)
    }
  }
  /** @type {object} */
  get description_map() {
    const ret = {
      'Время': 'time_string',
      'Дата': 'date_string',
      'Кто изменил': 'author_link'
    }
    this.data_.object_type === 'staff' ?
      ret['Кого изменил'] = 'href' :
      ret['Что изменил'] = 'href'

    return ret
  }

  /** @type {boolean} */
  set checked(value) { this.checked_ = !!value }

  /**
   * Delete event from server
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/audit_events/${this.uuid}`,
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

export default AuditEventModel
