import m from 'mithril'
import BasicControl from './basic-control'
import ExpireTimePicker from '../../date-time/expire-time-picker'

/**
 * Контрол для отображения и задания времени действия пропуска.
 * @class ExpireInput
 * @extends BasicControl
 * @alias ExpireInput
 * */
class ExpireInput extends BasicControl {
  /**
   * @typedef ExpireInput.Options
   *
   * @type {object}
   * @property {boolean} disabled  - Недоступность для редактирования, необязательный параметр
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * */
  constructor() {
    super()
  }

  oncreate(vnode) {
    super.oncreate(vnode)
  }

  onInput(expire) {
    this.opt_.model[this.opt_.model_prop] = expire
  }

  view(vnode) {
    // super.oninit(vnode)

    // console.log(vnode)
    console.log('expire-input', vnode.attrs.model[vnode.attrs.model_prop])
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),
      m(ExpireTimePicker, { expire: vnode.attrs.model[vnode.attrs.model_prop], on_input_cb: this.onInput.bind(this), disabled: this.opt_.disabled })
      // m(ExpireTimePicker, { expire: this.opt_.model[this.opt_.model_prop], on_input_cb: this.onInput.bind(this), disabled: this.opt_.disabled })
    ])
  }
}

export default ExpireInput
