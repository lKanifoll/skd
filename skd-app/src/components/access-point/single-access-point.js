'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class SingleAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  saveAccessPoint() {
    this.point_.terraB = this.point_.terraA
    this.point_.apbA = false
    this.point_.apbB = false
    super.saveAccessPoint()
  }

  view() {
    return m('.card.shadow', { key: this.point_.uuid }, [
      this.createCardHeader(),
      m('.card-body', [
        m(`#${this.point_.uuid}_status_container`),

        this.createTypeInput(),
        this.createTextFieldsInputs(),

        m('.mb-3', [
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Территория')),
            m('input.form-control', {
              type: 'text',
              id: `${this.point_.uuid}_terra_input`,
              value: this.point_.terraA,
              placeholder: 'Укажите территорию',
              oninput: m.withAttr('value', value => {
                this.point_.terraA = value
                this.point_.terraB = value
              })
            })
          ])
        ]),
        m('.mb-3',
          // Reader select
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
            m('select.custom-select', {
              value: this.point_.readerA,
              oninput: m.withAttr('value', value => {
                const reader = this.readers_.find(reader => reader.id === value)
                if (reader) {
                  this.point_.readerA = reader.id
                } else {
                  this.point_.readerA = ''
                }
              })
            }, [
              m('option', { value: '' }, ''),
              this.readers_.map(option => {
                return m('option', { key: option.prop, value: option.id }, option.description)
              })
            ]),
          ]),
          // Button select
          m('.input-group.mb-1', [
            m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
            m('select.custom-select', {
              value: this.point_.readerB,
              oninput: m.withAttr('value', value => {
                const button = this.buttons_.find(button => button.id === value)
                if (button) {
                  this.point_.readerB = button.id
                } else {
                  this.point_.readerB = ''
                }
              })
            }, [
              m('option', { value: '' }, ''),
              this.buttons_.map(option => {
                return m('option', { key: option.prop, value: option.id }, option.description)
              })
            ]),
          ])
        ),
        this.createDevicesControls()
      ]), // card-body
      m('#confirm_delete_dialog')
    ]) // card
  }
}
