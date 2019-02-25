'use-stict'
import m from 'mithril'

const CACHE_APPEND_SIZE_LIMIT = 1000

let cache = []
let latestTime = new Date(0)

export default class AuditEventModel {
  static find(from, to) {
    cache = []
    latestTime = new Date(0)
    return m.request({ method: 'GET', url: `/api/v1/audit_events`, data: { from: from.getTime(), to: to.getTime() } })
      .then(events => {
        cache = events.map(event => {
          const model = new AuditEventModel(event)
          if (latestTime < model.date_time) {
            latestTime = model.date_time
          }
          return model
        })
        return Promise.resolve(cache)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading audit events: ${err}`))
      })
  }

  static findMore(from, to) {
    return m.request({ method: 'GET', url: `/api/v1/audit_events`, data: { from: from.getTime(), to: to.getTime() } })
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
        return Promise.resolve(cache)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading audit events: ${err}`))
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
    this.timeString_ = this.dateTime_.toLocaleString() + '-' + this.dateTime_.getMilliseconds()
    this.checked_ = false
    this.humanType_ = this.data_.type
    this.rowClass_ = ''

    switch (this.data_.reason) {
      case 'CREATE': this.humanType_ = 'создание'; this.rowClass_ = 'table-success'; break
      case 'MODIFY_DATA': this.humanType_ = 'редактирование данных'; this.rowClass_ = 'table-light'; break
      case 'MODIFY_TOKEN': this.humanType_ = 'редактирование прав доступа'; this.rowClass_ = 'table-warning'; break
      case 'DELETE': this.humanType_ = 'удаление'; this.rowClass_ = 'table-danger'; break
      default: this.rowClass_ = 'table-light'
    }
  }

  get uuid() { return this.data_.uuid }

  get timestamp() { return this.data_.timestamp }

  get type() { return this.humanType_ }

  get row_class() { return this.rowClass_ }

  get time_string() { return this.timeString_ }

  get date_time() { return this.dateTime_ }

  get object_id() { return this.data_.object_id }

  get object_name() { return this.data_.object_name }

  get author_name() { return this.data_.author_name }

  get object_link() { return `/${this.data_.object_type}/${this.data_.object_id}` }

  get checked() { return this.checked_ }

  get href() {
    if (this.data_.type === 'DELETE') {
      return this.object_name
    }
    if (this.data_.object_type === 'devices' || this.data_.object_type === 'access_points') {
      return m(`a[href=/${this.data_.object_type}]`, { oncreate: m.route.link }, this.object_name)
    }
    return m(`a[href=${this.object_link}]`, { oncreate: m.route.link }, this.object_name)
  }

  set checked(value) { this.checked_ = value }

  delete() {
    cache = cache.filter(event => event.uuid !== this.uuid)
    return m.request({ method: 'DELETE', url: `/api/v1/audit_events/${this.uuid}` })
      .then(() => {
        cache = cache.filter(event => event.uuid !== this.uuid)
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error deleting event ${this.uuid}: ${err}`))
      })
  }
}
