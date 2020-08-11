'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

export default class TextInput extends BasicControl {
  constructor() {
    super()
    this.opt_ = {}
  }

  oninit(vnode) {
    super.oninit(vnode)
  }

  onInput(event) {
    if (this.opt_.model && this.opt_.model_prop) {
      this.opt_.model[this.opt_.model_prop] = event.target.value
    }
  }

  view(vnode) {
    this.oninit(vnode)

    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),
      m('input.form-control', {
        type: 'text',
        value: this.opt_.model[this.opt_.model_prop],
        disabled: this.opt_.disabled,
        oninput: () => this.onInput(event)
      }), // input
      m('.invalid-feedback', this.opt_.invalid_feedback)
    ]) // input-group
  }
}
