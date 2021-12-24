import m from 'mithril'
import BasicControl from './basic-control'

/**
 * Select котором можно выбрать либо true либо false
 * @class BooleanSelect
 * @extends BasicControl
 * @alias BooleanSelect
 * */
class BooleanSelect extends BasicControl {
  /**
   * @typedef BooleanSelect.Options
   * @type {object}
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {string} true_name  - Имя опции со значением true
   * @property {string} false_name - Имя опции со значением false
   * @property {boolean} required  - обязательное ли поле
   * @property {boolean} disabled  - Недоступность для редактирования, необязательный параметр
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и записывается вводимое значение
   * @property {string} model_prop - Имя свойства model
   * */

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.true_name = this.opt_.true_name || this.localized_.globalYes
    this.opt_.false_name = this.opt_.false_name || this.localized_.globalNo
  }

  onChange() {
    this.opt_.model[this.opt_.model_prop] = !this.opt_.model[this.opt_.model_prop]
    if (this.opt_.onchange) { this.opt_.onchange(this.opt_.model, this.opt_.model[this.opt_.model_prop]) }
  }

  view(vnode) {
    this.oninit(vnode)
    return m('.input-group', [
      this.opt_.name ? m('.input-group-prepend', m('span.input-group-text', this.opt_.name)) : null,
      m('select.custom-select', {
        value: this.opt_.model[this.opt_.model_prop],
        disabled: this.opt_.disabled,
        required: this.opt_.required,
        onchange: this.onChange.bind(this)
      }, [
        m('option', { value: 'true', selected: this.opt_.model[this.opt_.model_prop] }, this.opt_.true_name),
        m('option', { value: 'false', selected: !this.opt_.model[this.opt_.model_prop] }, this.opt_.false_name)
      ])
    ])
  }
}

export default BooleanSelect
