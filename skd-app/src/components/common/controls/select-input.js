'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

export default class SelectInput extends BasicControl {
  constructor() {
    super()
    this.opt_.options = []
  }

  onChange(event) {
    let value = event.target.value
    if (this.opt_.value_type === 'integer') { value = Number.parseInt(value, 10) }
    this.opt_.model[this.opt_.model_prop] = value
  }

  view(vnode) {
    this.oninit(vnode)

    const modelValue = this.opt_.model[this.opt_.model_prop]

    return m('.input-group', [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,
      m('select.custom-select', {
        value: modelValue,
        disabled: this.opt_.disabled,
        onchange: this.onChange.bind(this)
      }, this.opt_.options.map((option, idx) => m('option', { key: idx, value: option.value, selected: option.value === modelValue }, option.name)))
    ])
  }
}
