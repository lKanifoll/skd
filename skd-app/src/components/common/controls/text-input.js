'use strict'
import m from 'mithril'
import BasicControl from './basic-control'
import VALIDATIONS from '../../../validations'

/**
 * Текстовый инпут с возможностью задать имя
 * @class TextInput
 * @extends BasicControl
 * @alias TextInput
 */
class TextInput extends BasicControl {

  /**
   * @typedef TextInput.Options
   * @type {object}
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {string} type       - Тип поля, необязательный параметр
   * @property {boolean} required  - обязательное ли поле
   * @property {boolean} disabled  - Недоступность для редактирования, необязательный параметр
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * @property {string} css_class  - css class to apply on top wrapper div
   */

  constructor() {
    super()

    /** @type {TextInput.Options} */
    this.opt_ = {}
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.min_length = this.opt_.min_length || 0
  }

  onInput(event) {
    if (this.opt_.model && this.opt_.model_prop) {
      let value = event.target.value
      const validation = this.opt_.validation

      if(validation.value) {
        if (!(VALIDATIONS[validation.value])(value)) {
          event.target.classList.add('is-invalid')
        } else {
          event.target.classList.remove('is-invalid')
        }
      }

      // let value = event.target.value
      if (this.opt_.max_length) { if (value.length > this.opt_.max_length) { value = value.slice(0, this.opt_.max_length - 1); return } }

      this.opt_.model[this.opt_.model_prop] = value
    }
  }

  isInputValid(value) {
    if (this.opt_.min_length && value.length < this.opt_.min_length) { return false }
    if (this.opt_.max_length && value.length > this.opt_.max_length) { return false }

    return true
  }

  inputView() {
    const value = this.opt_.model[this.opt_.model_prop]
    const validation = this.opt_.validation

    return [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,
      m('input.form-control', {
        class: this.isInputValid(value) ? '' : 'is-invalid',
        type: this.opt_.type ? this.opt_.type : 'text',
        value,
        disabled: this.opt_.disabled,
        required: this.opt_.required,
        oninput: () => this.onInput(event)
      }), // input
      validation?.value
        ? m('.invalid-feedback', validation.text) //validation
        : null
    ]
  }
}

export default TextInput
