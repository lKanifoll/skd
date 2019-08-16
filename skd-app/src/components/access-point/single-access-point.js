'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class SingleAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  oninit(vnode) {
    super.oninit(vnode)
    const split = this.point_.terra.split(':', 3)
    this.terra_ = split[0] || ''
    this.floor_ = split[1] || ''
    this.building_ = split[2] || ''
  }

  validate() {
    let ok = super.validate()

    if (this.floor_ !== '' && isNaN(parseInt(this.floor_, 10))) {
      document.getElementById(`${this.point_.uuid}_floor_input`).classList.add('is-invalid')
      ok = false
    }

    if (this.point_.reader && this.readers_.find(reader => reader.id === this.point_.reader) === undefined) {
      return false
    }

    if (this.point_.button && this.buttons_.find(button => button.id === this.point_.button) === undefined) {
      return false
    }

    if (this.point_.remote_button && this.buttons_.find(button => button.id === this.point_.remote_button) === undefined) {
      return false
    }

    return ok
  }

  createInputs() {
    return m('div', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),

      // Territory inputs
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Территория')),
        m('input.form-control', {
          id: `${this.point_.uuid}_terra_input`,
          type: 'text',
          value: this.terra_,
          oninput:event => {
            this.terra_ = event.target.value
            this.point_.terra = `${this.terra_}:${this.floor_}:${this.building_}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_input`,
          type: 'text',
          value: this.floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (isNaN(floor)) { this.floor_ = '' } else { this.floor_ = floor.toString() }
            this.point_.terra = `${this.terra_}:${this.floor_}:${this.building_}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m('input.form-control', {
          id: `${this.point_.uuid}_building_input`,
          type: 'text',
          value: this.building_,
          oninput: m.withAttr('value', value => {
            this.building_ = value
            this.point_.terra = `${this.terra_}:${this.floor_}:${value}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
          })
        })
      ]),

      m('h6.card-title.mt-3', 'Устройства:'),

      // Reader select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          class: this.point_.reader && this.readers_.find(reader => reader.id === this.point_.reader) === undefined ? 'is-invalid' : '',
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
        m('.invalid-feedback', 'Назначенное устройство не существует, выберите другое!')
      ]),

      // Button select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
        m('select.custom-select', {
          class: this.point_.button && this.buttons_.find(button => button.id === this.point_.button) === undefined ? 'is-invalid' : '',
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
        m('.invalid-feedback', 'Назначенное устройство не существует, выберите другое!')
      ]),

      this.createLockAndSensorInputs(),

      // Remote button select
      m('.input-group.mt-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Кнопка удалённого открытия')),
        m('select.custom-select', {
          class: this.point_.remote_button && this.buttons_.find(button => button.id === this.point_.remote_button) === undefined ? 'is-invalid' : '',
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
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, выберите другое!')
      ])
    ]) // div
  }
}
