'use strict'
import m from 'mithril'
import genUuid from 'uuid/v1'

export default class SelectByName {
  constructor(vnode) {
    this.Model_ = vnode.attrs.Model
    this.onSelectCb_ = vnode.attrs.on_select_cb
    this.onErrorCb_ = vnode.attrs.on_error_cb
    this.selectedUuid_ = vnode.attrs.selected_uuid
    this.label_ = vnode.attrs.label
    this.selected_ = null
    this.items_ = []
    this.id_ = genUuid()
  }

  oncreate() {
    this.Model_.loadAll()
      .then(items => {
        this.items_ = items
        items.find(item => {
          if (item.uuid === this.selectedUuid_) {
            this.selected_ = item
            return true
          }
        })
      })
      .catch(err => {
        if (onErrorCb_) {
          this.onErrorCb_(new Error(`Не удалось загрузить данные: ${err}`))
        }
      })
  }

  view() {
    return [
      m('div', { class: 'input-group-prepend' }, m('span', { class: 'input-group-text', id: this.id_ }, this.label_)),
      m('select', {
        class: 'form-control',
        oninput: m.withAttr('value', value => {
          this.selected_ = this.items_.find(item => { return item.uuid === value })
          this.onSelectCb_(this.selected_)
        }),
        value: this.selected_ ? this.selected_.uuid : '',
        'aria-label': this.id_,
        'aria-describedby': this.id_
      },[
        m('option', { selected: !this.selected_ , value: null } ),
        this.items_.map(item => {
          return m('option', {
            key: item.uuid,
            value: item.uuid,
            selected: this.selected_ ? this.selected_.uuid === item.uuid : false,
          }, item.name)
        })
      ])
    ]
  }
}
