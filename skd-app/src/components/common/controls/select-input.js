import m from 'mithril'
import BasicControl from './basic-control'

/**
 * обычный Select с возможностью задать имя
 * @class SelectInput
 * @extends BasicControl
 * @alias SelectInput
 */
class SelectInput extends BasicControl {
  /**
   * On model value changed callback
   * @callback SelectInput.onChangeCallback
   * @param {object} model           - model object ref
   * @param {string|number} value    - new value (already set to model)
   * @param {string|number} oldValue - old value
   */

  /**
   * @typedef SelectInput.Options
   * @type {object}
   * @property {string} name                           - Имя поля, необязательный параметр
   * @property {array} options                         - опции, доступные для выбора. Каждая опция представляет собой объект со свойствами value - значением, и name - отображаемым именем
   * @property {boolean} required                      - обязательное ли поле, по умолчанию false
   * @property {boolean} disabled                      - Недоступность для редактирования, необязательный параметр
   * @property {object} model                          - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается выбранная опция
   * @property {string} model_prop                     - Имя свойства model, в которое будет записана выбранная опция
   * @property {string} css_class                      - css class to apply on top wrapper div
   * @property {string} css_style                      - css to apply on select div
   * @property {string} value_type                     - если integer, то вернет число, необязательный параметр
   * @property {SelectInput.onChangeCallback} onchange - on model value changed callback
   */

  constructor() {
    super()
    this.opt_.options = []
  }

  oninit(vnode) {
    super.oninit(vnode)
    if (!Array.isArray(this.opt_.options)) { this.opt_.options = [] }
  }

  onChange(event) {
    let value = event.target.value
    if (this.opt_.value_type === 'integer') { value = Number.parseInt(value, 10) }
    const oldValue = this.opt_.model[this.opt_.model_prop]
    this.opt_.model[this.opt_.model_prop] = value
    if (this.opt_.onchange) { this.opt_.onchange(this.opt_.model, value, oldValue) }
  }

  inputView() {
    const modelValue = this.opt_.model[this.opt_.model_prop]

    return [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,

      m(
        `select.custom-select${this.opt_.error_text ? '.is-invalid' : ''}`,
        {
          value: modelValue,
          disabled: !!this.opt_.disabled,
          required: this.opt_.required,
          onchange: this.onChange.bind(this),
          // style: vnode.attrs.css_style || {}
          style: this.opt_.css_style || {}
          // style: {}
        },
        this.opt_.options.map((option, idx) => m(
          'option',
          {
            key: idx,
            value: option.value,
            selected: option.value === modelValue
          },
          option.name
        ))
      ),

      this.opt_.error_text ? m('.invalid-feedback', this.opt_.error_text) : null
    ]
  }
}

export default SelectInput
