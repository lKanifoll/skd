'use strict'
import m from 'mithril'

export default class DropdownInput {
  constructor() {
    this.values_ = []
    this.value_ = ''
    this.filtered_ = []
    this.onInputCb_ = () => {}
    this.required_ = false
    this.acceptNewValues_ = true
  }

  oninit(vnode) {
    this.values_ = vnode.attrs.values || []
    this.value_ = vnode.attrs.current_value || ''
    this.onInputCb_ = vnode.attrs.on_input_cb || (() => {})
    this.required_ = !!vnode.attrs.required
    this.acceptNewValues_ = !!vnode.attrs.accept_new_values
    if (this.value_) {
      this.filtered_ = this.values_.filter(item => item.indexOf(this.value_) !== -1)
    } else {
      this.filtered_ = this.values_
    }
  }

  onupdate(vnode) {
    if (this.values_ !== vnode.attrs.values) {
      this.oninit(vnode)
    }
  }

  onInput(value) {
    this.filtered_ = []
    this.value_ = value
    if (value) {
      const lower = value.toLocaleLowerCase()
      this.filtered_ = this.values_.filter(item => item.toLocaleLowerCase().indexOf(lower) !== -1)
      if (this.acceptNewValues_) {
        this.onInputCb_(value)
      } else if (this.filtered_.length && value === this.filtered_[0]) {
        this.onInputCb_(value)
      }
    } else {
      this.filtered_ = this.values_
      if (!this.required_) { this.onInputCb_('') }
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
      m('.dropdown-menu.p-2', {
        style: { 'max-height': '250px', overflow: 'auto' }
      }, [
        this.filtered_.map(item => m('a.dropdown-item.text-center[href=#]', {
          onclick: event => { event.preventDefault(); this.value_ = item; this.filtered_ = [item]; this.onInputCb_(item) }
        }, item))
      ])
    ])
  }
}
