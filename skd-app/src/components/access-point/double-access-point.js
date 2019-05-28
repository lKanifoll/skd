'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class DoubleAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
    this.fields_.push(
      { prop: 'terraA', prop_name: 'Территория на стороне А', placeholder: 'Введите название территории A', oninput: event => { this.point_.terraA = event.target.value } },
      { prop: 'terraB', prop_name: 'Территория на стороне B', placeholder: 'Введите название территории B', oninput: event => { this.point_.terraB = event.target.value } },
    )
  }

  view() {
    return m('.card.shadow', { key: this.point_.uuid }, [
      this.createCardHeader(),
      m('.card-body', [
        m(`#${this.point_.uuid}_status_container`),

        this.createTypeInput(),
        this.createTextFieldsInputs(),
        m('.my-3',
          // Readres selects
          this.selects_.map(select => {
            return m('.input-group.mb-1', { key: select.prop }, [
              m('.input-group-prepend', m('span.input-group-text', select.name)),
              m('select.custom-select', {
                value: this.point_[select.prop],
                oninput: m.withAttr('value', value => {
                  const reader = this.readers_.find(reader => reader.id === value)
                  if (reader) {
                    this.point_[select.prop] = reader.id
                  } else {
                    this.point_[select.prop] = ''
                  }
                })
              }, [
                m('option', { value: '' }, ''),
                select.options.map(option => {
                  return m('option', { key: option.prop, value: option.id }, option.description)
                })
              ]),
            ])
          }),
        ),

        // APB
        m('.mb-3', [
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('.input-group-text', ['АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.terraA} -> ${this.point_.terraB}`)])),
            m('select.custom-select', {
              value: this.point_.apbA,
              oninput: m.withAttr('value', value => {
                  this.point_.apbA = value === 'true'
                })
              }, [
                m('option', { value: 'false', selected: !this.point_.apbA }, 'Выключен'),
                m('option', { value: 'true', selected: this.point_.apbA }, 'Включен')
              ])
          ]),

          m('.input-group.mb-4', [
            m('.input-group-prepend', m('.input-group-text', ['АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.terraB} -> ${this.point_.terraA}`)])),
            m('select.custom-select', {
              value: this.point_.abpB,
              oninput: m.withAttr('value', value => {
                  this.point_.apbB = value === 'true'
                })
              }, [
                m('option', { value: 'false', selected: !this.point_.apbB }, 'Выключен'),
                m('option', { value: 'true', selected: this.point_.apbB }, 'Включен')
              ])
          ])
        ]),

        this.createDevicesControls()
      ]), // card-body
      m('#confirm_delete_dialog')
    ]) // card
  }
}
