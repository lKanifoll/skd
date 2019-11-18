'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

export default class SelectByName {
  constructor(vnode) {
    this.id_ = genUuid()
    this.invalid_ = false
    this.selected_ = null
    this.items_ = []
    this.init(vnode)
  }

  init(vnode) {
    this.Model_ = vnode.attrs.Model
    this.items_ = vnode.attrs.models || this.items_
    this.onSelectCb_ = vnode.attrs.on_select_cb || (() => {})
    this.onErrorCb_ = vnode.attrs.on_error_cb || (() => {})
    this.selectedUuid_ = vnode.attrs.selected_uuid
    this.label_ = vnode.attrs.label
    this.invalidFeedback_ = vnode.attrs.invalid_feedback || 'Указанное значение не существует'
    this.empty_option_ = vnode.attrs.empty_option || ''

    // Do not load if already have preloaded models
    if (this.items_.length) {
      const found = this.items_.find(item => {
        if (item.uuid === this.selectedUuid_) {
          this.selected_ = item
          return true
        }
      })

      this.invalid_ = this.selectedUuid_ && !found
      return
    }

    this.Model_.loadAll()
      .then(items => {
        this.items_ = items
        const found = items.find(item => {
          if (item.uuid === this.selectedUuid_) {
            this.selected_ = item
            return true
          }
        })
        this.invalid_ = this.selectedUuid_ && !found
        m.redraw()
      })
      .catch(err => {
        this.onErrorCb_(err)
      })
  }

  onupdate(vnode) {
    if (this.Model_ !== vnode.attrs.Model ||
        (vnode.attrs.models && this.items_ !== vnode.attrs.models) ||
        vnode.attrs.selected_uuid !== this.selectedUuid_) {
      this.init(vnode)
      m.redraw()
    }
  }

  view() {
    return [
      m('.input-group-prepend', m('.input-group-text', { id: this.id_ }, this.label_)),
      m('select.custom-select', {
        oninput: m.withAttr('value', value => {
          this.selected_ = this.items_.find(item => { return item.uuid === value })
          this.invalid_ = false
          this.onSelectCb_(this.selected_)
        }),
        value: this.selected_ ? this.selected_.uuid : '',
        'aria-label': this.id_,
        'aria-describedby': this.id_,
        class: this.invalid_ ? 'is-invalid' : ''
      },[
        this.invalid_ ? m('option', { selected: true, value: '' }, '') : null,
        m('option', { selected: !this.selected_, value: '' }, this.empty_option_),
        this.items_.map(item => {
          return m('option', {
            key: item.uuid,
            value: item.uuid,
            selected: this.selected_ ? this.selected_.uuid === item.uuid : false,
          }, item.name)
        })
      ]),
      m('.invalid-feedback', this.invalidFeedback_)
    ]
  }
}
