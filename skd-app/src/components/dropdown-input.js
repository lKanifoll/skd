'use strict'
import m from 'mithril'

export default class DropdownInput {
  constructor() {
    this.values_ = []
    this.value_ = ''
    this.filtered_ = []
    this.onInputCb_ = () => {}
    this.required_ = false
  }

  oninit(vnode) {
    this.values_ = vnode.attrs.values
    this.value_ = vnode.attrs.current_value || ''
    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})
    this.required_ = !!vnode.attrs.required
    if (this.value_) {
      this.filtered_ = this.values_.filter(item => item.indexOf(this.value_) !== -1)
    } else {
      this.filtered_ = this.values_.slice(0, 10)
    }
  }

  onupdate(vnode) {
    if (this.values_ !== vnode.attrs.values) {
      this.oninit(vnode)
    }
  }

  onInput(value) {
    this.filtered_.length = 0
    this.value_ = value
    for (let item of this.values_) {
      if (item.indexOf(value) !== -1) { this.filtered_.push(item) }
      if (this.filtered_.length > 9) { break }
    }
    if (this.filtered_.length && value === this.filtered_[0]) {
      this.onInputCb_(value)
    }
  }

  view() {
    return m('.dropdown.flex-grow-1', [
      m('input.form-control', {
        type: 'text',
        'data-toggle': 'dropdown',
        'aria-expanded': 'false',
        value: this.value_,
        required: this.required_,
        oninput: m.withAttr('value', value => this.onInput(value))
      }),
      m('.dropdown-menu.p-2', [
        this.filtered_.map(item => m('a.dropdown-item.text-center[href=#]', {
          onclick: event => { event.preventDefault(); this.value_ = item; this.filtered_ = [item]; this.onInputCb_(item) }
        }, item)),
        this.filtered_.length < this.values_.length ?
          m('a.dropdown-item.text-center[href=#].disabled', { onclick: event => event.preventDefault() }, '...') : null
      ])
    ])
  }
}
