'use strict'
import TextInput from './text-input'

export default class NumberInput extends TextInput {
  constructor() {
    super()
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.invalid_feedback = this.opt_.invalid_feedback || 'Введите число'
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

    if (Number.isNaN(num)) { return event.target.classList.add('is-invalid') }
    this.opt_.model[this.opt_.model_prop] = num
    event.target.classList.remove('is-invalid')
  }
}
