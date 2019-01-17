'use-stict'
import m from 'mithril'

let cache = []

export default class AuditEventModel {
  static find(from, to) {
    cache = []
    return m.request({ method: 'GET', url: `/v1/audit_events`, data: { from: Math.round(from/1000), to: Math.round(to/1000) } })
      .then(events => {
        cache = events.map(event => new AuditEventModel(event))
        return Promise.resolve(cache)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading audit events: ${err}`))
      })
  }

  static getCached() {
    return cache
  }

  constructor(data) {
    this.data_ = data
    this.time_string_ = new Date(this.data_.timestamp*1000).toLocaleString()
    this.checked_ = false
    this.humanType_ = this.data_.type
    this.rowClass_ = ''

    switch (this.data_.type) {
      case 'CREATE': this.humanType_ = 'создание'; this.rowClass_ = 'table-success'; break
      case 'MODIFY_DATA': this.humanType_ = 'редактирование данных'; this.rowClass_ = 'table-light'; break
      case 'MODIFY_TOKEN': this.humanType_ = 'редактирование прав доступа'; this.rowClass_ = 'table-warning'; break
      case 'DELETE': this.humanType_ = 'удаление'; this.rowClass_ = 'table-danger'; break
    }
  }

  get uuid() { return this.data_.uuid }

  get type() { return this.humanType_ }

  get row_class() { return this.rowClass_ }

  get time_string() { return this.time_string_ }

  get object_id() { return this.data_.object_id }

  get object_name() { return this.data_.object_name }

  get author_name() { return this.data_.author_name }

  get object_link() { return `/${this.data_.object_type}/${this.data_.object_id}` }

  get checked() { return this.checked_ }

  get href() {
    if (this.data_.type === 'DELETE') {
      return this.object_name
    }
    return m(`a[href=${this.object_link}]`, { oncreate: m.route.link }, this.object_name)
  }

  set checked(value) { this.checked_ = value }

  delete() {
    return m.request({ method: 'DELETE', url: `/v1/audit_events/${this.uuid}` })
      .then(() => {
        cache = cache.filter(event => event.uuid !== this.uuid)
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error deleting event ${this.uuid}: ${err}`))
      })
  }
}
