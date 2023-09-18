import m from 'mithril'
import BaseSelectInput from '../common/controls/select-input'

/**
 * Select с возможностью задать label, при изменение записывает в модель имя и значение выбранного варианта
 * @class SelectInput
 * @extends BasicControl
 * @alias SelectInput
 */
class SelectInput extends BaseSelectInput {
  constructor() {
    super()
    this.opt_.options = []
  }

  onChange(event) {
    let value = event.target.value
    const name = event.target.selectedOptions[0].innerText
    if (this.opt_.value_type === 'integer') { value = Number.parseInt(value, 10) }
    const oldValue = this.opt_.model[this.opt_.model_prop]
    this.opt_.model[this.opt_.model_prop] = { value, name }
    if (this.opt_.onchange) { this.opt_.onchange(this.opt_.model, value, oldValue) }
  }

  inputView() {
    const modelValue = this.opt_.model[this.opt_.model_prop.value]

    return [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,

      m(
        `select.custom-select${this.opt_.error_text ? '.is-invalid' : ''}`,
        {
          value: modelValue,
          disabled: !!this.opt_.disabled,
          required: this.opt_.required,
          onchange: this.onChange.bind(this),
          style: this.opt_.css_style || {},
        },
        this.opt_.options.map((option, idx) => m(
          'option',
          {
            key: idx,
            value: option.value,
            selected: option.value === modelValue,
            hidden: option.hidden
          },
          option.name
        ))
      ),

      this.opt_.error_text ? m('.invalid-feedback', this.opt_.error_text) : null
    ]
  }
}

export default SelectInput
