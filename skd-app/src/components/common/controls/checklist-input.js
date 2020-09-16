'use strict'
import m from 'mithril'
import BasicControl from './basic-control'
import { v1 as genUuid } from 'uuid'

/**
 * Список чекбоксов
 * @class CheckListInput
 * @extends BasicControl
 * @alias CheckListInput
 * */
class CheckListInput extends BasicControl {
  /**
   * @typedef CheckListInput.Options
   * @type {object}
   * @property {boolean} disabled  - Недоступность для редактирования всех чекбоксов, необязательный параметр
   * @property {string} name       - Имя поля, необязательный параметр
   * @property {array} options     - опции, доступные для выбора. Каждая опция представляет собой объект со свойствами value - значением, и name - отображаемым именем
   * @property {object} model      - экземпляр класса (или просто объект), из чьего свойства читается и куда записывается выбранная опция
   * @property {string} model_prop - Имя свойства model, в которое будет записана выбранная опция
   * */
  constructor() {
    super()
    this.id_ = genUuid()
    this.selected_ = []
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.opt_.options = this.opt_.options || []
  }

  onChange(_event, option, isSelected) {
    if (isSelected) { this.opt_.model[this.opt_.model_prop] = this.opt_.model[this.opt_.model_prop].filter(item => item != option.value) }
    else { this.opt_.model[this.opt_.model_prop].push(option.value) }
  }

  view(vnode) {
    super.view(vnode)

    return m('.', [
      m('span.input-group-text.rounded-0', this.opt_.name),
      m('.card.rounded-0', [
        m('.card-body.p-2.border-top-0', [
          // m('.card-title', m('h5', this.opt_.name)),
          this.opt_.options.map(option => {
            const selected = this.opt_.model[this.opt_.model_prop].some(item => item == option.value)
            return m('.custom-control.custom-checkbox', [
              m('input.custom-control-input', {
                id: `${this.id_}_${option.value}`,
                type: 'checkbox',
                checked: selected,
                disabled: this.opt_.disabled,
                onchange: event => this.onChange(event, option, selected)
              }),
              m('label.custom-control-label', { for: `${this.id_}_${option.value}` }, option.name)
            ])
          }) // map
        ]) // card-body
      ]) // card
    ])
  }
}

export default CheckListInput