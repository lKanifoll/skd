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
    this.opt_.min_length = this.opt_.min_length || 0
  }

  onInput(event) {

    if (this.opt_.model && this.opt_.model_prop) {

      let value = event.target.value
      if (this.opt_.max_length) { if (value.length > this.opt_.max_length) { value = value.slice(0, this.opt_.max_length - 1); return } }

      this.opt_.model[this.opt_.model_prop] = value
    }
  }

  isInputValid(value) {
    if (this.opt_.min_length && value.length < this.opt_.min_length) { return false }
    if (this.opt_.max_length && value.length > this.opt_.max_length) { return false }

    return true
  }

  view(vnode) {
    this.oninit(vnode)

    const value = this.opt_.model[this.opt_.model_prop]
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),
      m('input.form-control', {
        class: this.isInputValid(value) ? '' : 'is-invalid',
        type: 'text',
        value,
        disabled: this.opt_.disabled,
        required: this.opt_.requied,
        oninput: () => this.onInput(event)
      }), // input
      m('.invalid-feedback', this.opt_.invalid_feedback)
    ]) // input-group
  }
}
