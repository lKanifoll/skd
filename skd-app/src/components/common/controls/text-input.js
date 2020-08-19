'use strict'
import m from 'mithril'
import BasicControl from './basic-control'

/**
 * Текстовый инпут с возможностью задать имя
 * @class TextInput
 * @extends BasicControl
 * @alias TextInput
 * */
class TextInput extends BasicControl {
  /**
   * @typedef TextInput.Options
   * @type {object}
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {boolean} disabled  - Недоступность для редактирования, необязательный параметр
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * */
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

export default TextInput