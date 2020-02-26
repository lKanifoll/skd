'use strict'

import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'
import DropdownInput from '../dropdown-input'

export default class BarrierAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  oninit(vnode) {
    super.oninit(vnode)
    let split = this.point_.side_a_terra.split(':', 3)
    this.side_a_zone_ = split[0] || ''
    this.side_a_floor_ = split[1] || ''
    this.side_a_building_ = split[2] || ''

    split = this.point_.side_b_terra.split(':', 3)
    this.side_b_zone_ = split[0] || ''
    this.side_b_floor_ = split[1] || ''
    this.side_b_building_ = split[2] || ''
  }

  async cloneModel() {

  }

  createUpDownControls() {
    return [
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Реле подъёма')),
        m('select.custom-select', {
          id: this.point_.uuid + '_up_lock_select',
          class: this.point_.up_lock && this.locks_.find(lock => lock.id === this.point_.up_lock) === undefined ? 'is-invalid' : '',
          value: this.point_.up_lock,
          onchange: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')
            this.point_.up_lock = value
            if (this.point_.down_lock === this.point_.up_lock) { this.down_lock = '' }
            this.setControllerFromDevice(value)
          }
        }, [
          m('option', { value: '', selected: this.point_.up_lock === '' }, ''),
          this.locks_.map(lock => {
            if (this.controller_ && lock.controller !== this.controller_) { return null }
            return m('option', {
              key: lock.id,
              value: lock.id,
              selected: this.point_.up_lock === lock.id
            }, lock.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Кнопка опускания')),
        m('select.custom-select', {
          id: this.point_.uuid + '_down_lock_select',
          class: this.point_.down_lock && this.locks_.find(lock => lock.id === this.point_.down_lock) === undefined ? 'is-invalid' : '',
          value: this.point_.down_lock,
          onchange: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')
            this.point_.down_lock = value
            if (this.point_.down_lock === this.point_.up_lock) { this.up_lock = '' }
            this.setControllerFromDevice(value)
          }
        }, [
          m('option', { value: '', selected: this.point_.down_lock === '' }, ''),
          this.locks_.map(lock => {
            if (this.controller_ && lock.controller !== this.controller_) { return null }
            return m('option', {
              key: lock.id,
              value: lock.id,
              selected: this.point_.down_lock === lock.id
            }, lock.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ])
    ]
  }

  createInputs() {
    return m('', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),
      m('.mt-1.mb-1', this.createRemoteButtonSelect()),

      // Up/Down controls
      this.createUpDownControls(),
      this.createControllerSelect(),

      m('h6.card-title.mt-3', 'Сторона А'),

      // Terra
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Зона')),
        m(DropdownInput, {
          values: this.zonesDir_,
          current_value: this.side_a_zone_,
          accept_new_values: true,
          on_input_cb: value => {
            this.side_a_zone_ = value
            this.point_.side_a_terra = `${value}:${this.side_a_floor_}:${this.side_a_building_}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_a_input`,
          type: 'text',
          value: this.side_a_floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (isNaN(floor)) { this.side_a_floor_ = '' } else { this.side_a_floor_ = floor.toString() }
            this.point_.side_a_terra = `${this.side_a_zone_}:${this.side_a_floor_}:${this.side_a_building_}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m(DropdownInput, {
          values: this.buildingsDir_,
          current_value: this.side_a_building_,
          accept_new_values: true,
          on_input_cb: value => {
            this.side_a_building_ = value
            this.point_.side_a_terra = `${this.side_a_zone_}:${this.side_a_floor_}:${value}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          }
        })
      ]),

      // Reader
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_a_reader_select',
          class: this.point_.side_a_reader && this.readers_.find(reader => reader.id === this.point_.side_a_reader) === undefined ? 'is-invalid' : '',
          value: this.point_.side_a_reader,
          onchange: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')
            this.point_.side_a_reader = value
            this.setControllerFromDevice(value)
            if (value && this.point_.side_b_reader === value) {
              this.point_.side_b_reader = ''
            }
          }
        }, [
          m('option', { selected: this.point_.side_a_reader === '',  value: '' }, ''),
          this.readers_.map(reader => {
            if (this.controller_ && reader.controller !== this.controller_) { return null }
            return m('option', {
              key: reader.id,
              value: reader.id,
              selected: this.point_.side_a_reader === reader.id
            }, reader.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // APB
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('.input-group-text', [
          'Зональный контроль',
          m('span.font-weight-bold.ml-1', ` ${this.point_.side_a_terra.split(':', 1)[0]} -> ${this.point_.side_b_terra.split(':', 1)[0]}`)
        ])),
        m('select.custom-select', {
          value: this.point_.side_a_apb,
          onchange: m.withAttr('value', value => {
            this.point_.side_a_apb = (value === 'true')
          })
        }, [
          m('option', { value: 'false', selected: !this.point_.side_a_apb }, 'Выключен'),
          m('option', { value: 'true', selected: this.point_.side_a_apb }, 'Включен')
        ])
      ]),

      // Identification method
      m('.input-group.mb-4', [
        m('.input-group-prepend', m('.input-group-text', 'Метод идентификации')),
        m('select.custom-select', {
          value: this.point_.side_a_identification_method,
          onchange: m.withAttr('value', value => this.point_.side_a_identification_method = value)
        }, [
          m('option', { value: 'card', selected: this.point_.side_a_identification_method === 'card' }, 'по карте'),
          m('option', { value: 'card_and_pin', selected: this.point_.side_a_identification_method === 'card_and_pin' }, 'по карте и пин коду'),
          m('option', { value: 'card_or_pin', selected: this.point_.side_a_identification_method === 'card_or_pin' }, 'по карте или пин коду'),
        ])
      ]),

      m('h6.card-title.mt-3', 'Сторона B'),

      // Terra
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Зона')),
        m(DropdownInput, {
          values: this.zonesDir_,
          current_value: this.side_b_zone_,
          accept_new_values: true,
          on_input_cb: value => {
            this.side_b_zone_ = value
            this.point_.side_b_terra = `${value}:${this.side_b_floor_}:${this.side_b_building_}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_b_input`,
          type: 'text',
          value: this.side_b_floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (isNaN(floor)) { this.side_b_floor_ = '' } else { this.side_b_floor_ = floor.toString() }
            this.point_.side_b_terra = `${this.side_b_zone_}:${this.side_b_floor_}:${this.side_b_building_}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m(DropdownInput, {
          values: this.buildingsDir_,
          current_value: this.side_b_building_,
          accept_new_values: true,
          on_input_cb: value => {
            this.side_b_building_ = value
            this.point_.side_b_terra = `${this.side_b_zone_}:${this.side_b_floor_}:${value}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          }
        })
      ]),

      // Reader
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_b_reader_select',
          class: this.point_.side_b_reader && this.readers_.find(reader => reader.id === this.point_.side_b_reader) === undefined ? 'is-invalid' : '',
          value: this.point_.side_b_reader,
          onchange: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_b_reader = value
            if (value && this.point_.side_b_reader === this.point_.side_a_reader) {
              this.point_.side_a_reader = ''
            }
          }
        }, [
          m('option', { selected: this.point_.side_b_reader === '',  value: '' }, ''),
          this.readers_.map(reader => {
            if (this.controller_ && reader.controller !== this.controller_) { return null }
            return m('option', {
              selected: this.point_.side_b_reader === reader.id,
              value: reader.id,
              key: reader.id,
            }, reader.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // APB
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('.input-group-text', [
          'Зональный контроль',
          m('span.font-weight-bold.ml-1', ` ${this.point_.side_b_terra.split(':', 1)[0]} -> ${this.point_.side_a_terra.split(':', 1)[0]}`)
        ])),
        m('select.custom-select', {
          value: this.point_.side_b_apb,
          onchange: m.withAttr('value', value => {
              this.point_.side_b_apb = (value === 'true')
            })
          }, [
            m('option', { value: 'false', selected: !this.point_.side_b_apb }, 'Выключен'),
            m('option', { value: 'true', selected: this.point_.side_b_apb }, 'Включен')
          ])
      ]),

      // Identification method
      m('.input-group', [
        m('.input-group-prepend', m('.input-group-text', 'Метод идентификации')),
        m('select.custom-select', {
          value: this.point_.side_b_identification_method,
          onchange: m.withAttr('value', value => this.point_.side_b_identification_method = value)
        }, [
          m('option', { value: 'card', selected: this.point_.side_b_identification_method === 'card' }, 'по карте'),
          m('option', { value: 'card_and_pin', selected: this.point_.side_b_identification_method === 'card_and_pin' }, 'по карте и пин коду'),
          m('option', { value: 'card_or_pin', selected: this.point_.side_b_identification_method === 'card_or_pin' }, 'по карте или пин коду'),
        ])
      ])
    ]) // div
  }
}
