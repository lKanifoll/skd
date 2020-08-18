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

export default TextInput