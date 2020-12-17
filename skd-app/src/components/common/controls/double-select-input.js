import m from 'mithril'
import BasicControl from './basic-control'
import SelectInput from './select-input'

class DoubleSelectInput extends BasicControl {
  inputView() {
    const opt = this.opt_
    const firstSelect = opt.firstSelect
    const secondSelect = opt.secondSelect
    const firstModelValue = firstSelect.model[firstSelect.model_prop]
    const secondModelValue = secondSelect.model[secondSelect.model_prop]

    const isManualHidden = typeof secondSelect.hidden === 'boolean'

    return m('.d-inline-flex.w-100', [
      m(SelectInput, {
        name: opt.name,
        value: firstModelValue,
        options: firstSelect.options,
        model: firstSelect.model,
        model_prop: firstSelect.model_prop,
        onchange: firstSelect.onchange,
        disabled: opt.show_spinner || firstSelect.disabled,
        required: firstSelect.required,
        error_text: firstSelect.error_text,
        value_type: firstSelect.value_type
      }),
      (isManualHidden && !secondSelect.hidden && !!firstModelValue) || (!isManualHidden && !!firstModelValue)
        ? m(SelectInput, {
          value: secondModelValue,
          options: secondSelect.options,
          model: secondSelect.model,
          model_prop: secondSelect.model_prop,
          onchange: secondSelect.onchange,
          disabled: opt.show_spinner || secondSelect.disabled,
          required: secondSelect.required,
          error_text: secondSelect.error_text,
          value_type: secondSelect.value_type
        })
        : null,
      opt.show_spinner ? m('.spinner-border.text-secondary.mx-4.position-absolute', { style: { left: '45%' } }) : null
    ])
  }
}

export default DoubleSelectInput
