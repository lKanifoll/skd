'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

export default class BooleanSelect extends BasicControl {
  constructor() {
    super()
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.true_name = this.opt_.true_name || 'Да'
    this.opt_.false_name = this.opt_.false_name || 'Нет'
  }

  onChange() {
    this.opt_.model[this.opt_.model_prop] = !this.opt_.model[this.opt_.model_prop]
  }

  view(vnode) {
    this.oninit(vnode)
    return m('.input-group', [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,
      m('select.custom-select', {
        value: this.opt_.model[this.opt_.model_prop],
        disabled: this.opt_.disabled,
        onchange: this.onChange.bind(this)
      }, [
        m('option', { value: 'true', selected: this.opt_.model[this.opt_.model_prop] }, this.opt_.true_name),
        m('option', { value: 'false', selected: !this.opt_.model[this.opt_.model_prop] }, this.opt_.false_name)
      ])
    ])
  }
}
