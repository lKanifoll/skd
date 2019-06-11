'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class SingleAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
    this.fields_.push({
      prop: 'terra',
      prop_name: 'Территория',
      placeholder: 'Укажите территорию',
      oninput: m.withAttr('value', value => this.point_.terra = value)
    })
  }

  createInputs() {
    return m('div', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),

      m('h6.card-title.mt-3', 'Устройства:'),

      // Reader select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          value: this.point_.reader,
          oninput: m.withAttr('value', value => {
            const reader = this.readers_.find(reader => reader.id === value)
            if (reader) { this.point_.reader = reader.id } else { this.point_.reader = '' }
          })
        }, [
          m('option', { value: '' }, ''),
          this.readers_.map(reader => {
            return m('option', {
              key: reader.id,
              value: reader.id,
              selected: this.point_.reader === reader.id
            }, reader.description)
          })
        ]),
      ]),

      // Button select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
        m('select.custom-select', {
          value: this.point_.button,
          oninput: m.withAttr('value', value => {
            const button = this.buttons_.find(button => button.id === value)
            if (button) {
              this.point_.button = button.id
            } else {
              this.point_.button = ''
            }
            if (this.point_.button && this.point_.remote_button === this.point_.button) {
              this.point_.remote_button = ''
            }
          })
        }, [
          m('option', { value: '', selected: this.point_.button === '' }, ''),
          this.buttons_.map(button => {
            return m('option', {
              key: button.id,
              value: button.id,
              selected: this.point_.button === button.id
             }, button.description)
          })
        ]),
      ]),

      this.createLockAndSensorInputs(),

      // Remote button select
      m('.input-group.mt-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Кнопка удалённого открытия')),
        m('select.custom-select', {
          value: this.point_.remote_button,
          oninput: m.withAttr('value', value => {
            this.point_.remote_button = this.buttons_.find(button => button.id === value).id
            if (this.point_.button && this.point_.remote_button === this.point_.button) {
              this.point_.button = ''
            }
          })
        }, [
          m('option', { value: '', selected: this.point_.remote_button === '' }, ''),
          this.buttons_.map(button => {
            return m('option', {
              key: button.id,
              value: button.id,
              selected: button.id === this.point_.remote_button.id
            }, button.description)
          })
        ])
      ])
    ]) // div
  }
}
