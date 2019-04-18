'use strict'
import m from 'mithril'

export default class LongList {
  constructor(vnode) {
    this.start_ = 0
    this.values_ = vnode.attrs.values
    this.filtered_ = this.values_
    this.search_ = false
    this.searchValue_ = ''
  }

  onupdate(vnode) {
    if (this.values_ !== vnode.attrs.values) {
      this.start_ = 0
      this.values_ = vnode.attrs.values
      this.filtered_ = this.values_
      this.search_ = false
      this.searchValue_ = ''
      m.redraw()
    }
  }

  view() {
    if (this.values_.length <= 10) {
      return m('ul.list-group.list-group-flush', [
        this.filtered_.map(value => m('li.list-group-item', { key: value }, value))
      ])
    } else {
      const part = this.filtered_.slice(this.start_, this.start_ + 10)
      return m('ul.list-group.list-group-flush', [
        m('li.list-group-item', m('.input-group', [
          m('.input-group-prepend', m('span.input-group-text', m('i.fa.fa-search'))),
          m('input.form-control', {
            type: 'search',
            placeholder: 'Поиск',
            value: this.searchValue_,
            oninput: m.withAttr('value', value => {
              this.searchValue_ = value
              if (!value) {
                this.search_ = false
                this.filtered_ = this.values_
                return
              }

              this.search_ = true
              this.filtered_ = this.values_.filter(item => {
                const str = value.toLocaleLowerCase()
                if (item.toLocaleLowerCase().search(str) !== -1) {
                  return true
                } else {
                  return false
                }
              })
              this.start_ = 0
            })
          })
        ])),
        this.start_ === 0 ? m('') :
          m('li.list-group-item.text-center.btn', { onclick: () => { this.start_ -= 10 } }, m('i.fa.fa-chevron-up')),
        part.map(value => m('li.list-group-item', { key: value }, value)),
        this.start_ + 10 >= this.filtered_.length ? m('') :
          m('li.list-group-item.text-center.btn', { onclick: () => { this.start_ += 10 } }, m('i.fa.fa-chevron-down'))
      ])
    }
  }
}
