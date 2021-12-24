import TextInput from './text-input'

/**
 * Input, в который можно ввести только числа
 * @class NumberInput
 * @extends TextInput
 * @alias NumberInput
 */
class NumberInput extends TextInput {
  /**
   * @typedef NumberInput.Options
   * @type {object}
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {boolean} required  - обязательное ли поле
   * @property {boolean} disabled  - Недоступность для редактирования, необязательный параметр
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * @property {string} css_class  - css class to apply on top wrapper div
   */

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.invalid_feedback = this.opt_.invalid_feedback || this.localized_.controlNumberInputPlaceholder
  }

  onInput(event) {
    if (!this.opt_.model || !this.opt_.model_prop) { return }

    const value = event.target.value
    if (!value) {
      this.opt_.model[this.opt_.model_prop] = value
      event.target.classList.add('is-invalid')
      return
    }

    const num = Number.parseInt(value, 10)

    if (Number.isNaN(num)) { event.target.classList.add('is-invalid'); return }
    this.opt_.model[this.opt_.model_prop] = num
    event.target.classList.remove('is-invalid')
  }
}

export default NumberInput
