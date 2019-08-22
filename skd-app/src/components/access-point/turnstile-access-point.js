'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'

export default class TurnstileAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  oninit(vnode) {
    super.oninit(vnode)
    let split = this.point_.side_a_terra.split(':', 3)
    this.side_a_terra_ = split[0] || ''
    this.side_a_floor_ = split[1] || ''
    this.side_a_building_ = split[2] || ''

    split = this.point_.side_b_terra.split(':', 3)
    this.side_b_terra_ = split[0] || ''
    this.side_b_floor_ = split[1] || ''
    this.side_b_building_ = split[2] || ''
  }

  validate() {
    let ok = super.validate()

    if (this.point_.side_a_reader && this.readers_.find(reader => reader.id === this.point_.side_a_reader) === undefined) {
      return false
    }

    if (this.point_.side_b_reader && this.readers_.find(reader => reader.id === this.point_.side_b_reader) === undefined) {
      return false
    }

    if (this.point_.side_a_lock && this.locks_.find(lock => lock.id === this.point_.side_a_lock) === undefined) {
      return false
    }

    if (this.point_.side_b_lock && this.locks_.find(lock => lock.id === this.point_.side_b_lock) === undefined) {
      return false
    }

    if (this.point_.side_a_open_senlsor && this.inputs_.find(input => input.id === this.point_.side_a_open_sensor) === undefined) {
      return false
    }

    if (this.point_.side_b_open_sensor && this.inputs_.find(input => input.id === this.point_.side_b_open_sensor) === undefined) {
      return false
    }

    return ok
  }

  createInputs() {
    return m('div', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),
      m('.mt-1', this.createRemoteButtonSelect()),

      m('h6.card-title.mt-3', 'Сторона А'),

      // Terra
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Территория')),
        m('input.form-control', {
          id: `${this.point_.uuid}_terra_a_input`,
          type: 'text',
          value: this.side_a_terra_,
          oninput: m.withAttr('value', value => {
            this.side_a_terra_ = value
            this.point_.side_a_terra = `${value}:${this.side_a_floor_}:${this.side_a_building_}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          })
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_a_input`,
          type: 'text',
          value: this.side_a_floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (isNaN(floor)) { this.side_a_floor_ = '' } else { this.side_a_floor_ = floor.toString() }
            this.point_.side_a_terra = `${this.side_a_terra_}:${this.side_a_floor_}:${this.side_a_building_}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m('input.form-control', {
          id: `${this.point_.uuid}_building_a_input`,
          type: 'text',
          value: this.side_a_building_,
          oninput: m.withAttr('value', value => {
            this.side_a_building_ = value
            this.point_.side_a_terra = `${this.side_a_terra_}:${this.side_a_floor_}:${value}`
            if (this.point_.side_a_terra === '::') { this.point_.side_a_terra = '' }
          })
        })
      ]),

      // APB
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('.input-group-text', [
          'АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.side_a_terra.split(':', 1)[0]} -> ${this.point_.side_b_terra.split(':', 1)[0]}`)
        ])),
        m('select.custom-select', {
          value: this.point_.side_a_apb,
          oninput: m.withAttr('value', value => {
            this.point_.side_a_apb = value === 'true'
          })
        }, [
          m('option', { value: 'false', selected: !this.point_.side_a_apb }, 'Выключен'),
          m('option', { value: 'true', selected: this.point_.side_a_apb }, 'Включен')
        ])
      ]),

      // Reader
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_a_reader_select',
          class: this.point_.side_a_reader && this.readers_.find(reader => reader.id === this.point_.side_a_reader) === undefined ? 'is-invalid' : '',
          value: this.point_.side_a_reader,
          oninput: event => {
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
              selected: this.point_.side_a_reader === reader.id,
              value: reader.id
            }, reader.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // Lock
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Реле замка')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_a_lock_select',
          class: this.point_.side_a_lock && this.locks_.find(lock => lock.id === this.point_.side_a_lock) === undefined ? 'is-invalid' : '',
          value: this.point_.side_a_lock,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_a_lock = value
            this.setControllerFromDevice(value)
            if (value && this.point_.side_b_lock === value) {
              this.point_.side_b_lock = ''
            }
          }
        }, [
          m('option', { value: '', selected: this.point_.side_a_lock === '' }, ''),
          this.locks_.map(lock => {
            if (this.controller_ && lock.controller !== this.controller_) { return null }
            return m('option', {
              key: lock.id,
              value: lock.id,
              selected: this.point_.side_a_lock === lock.id
            }, lock.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // Open sensor
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', 'Датчик положения двери')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_a_open_sensor_select',
          class: this.point_.side_a_open_sensor && this.inputs_.find(input => input.id === this.point_.side_a_open_sensor) === undefined ? 'is-invalid' : '',
          value: this.point_.side_a_open_sensor,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_a_open_sensor = value
            this.setControllerFromDevice(value)
            // Remove collisions with other sensor and remote button
            if (value && this.point_.side_b_open_sensor === value) {
              this.point_.side_b_open_sensor = ''
            }
            if (value && this.point_.remote_button === value) {
              this.point_.remote_button = ''
            }
          }
        }, [
          m('option', { value: '', selected: this.point_.side_a_open_sensor === '' }, ''),
          this.inputs_.map(input => {
            if (this.controller_ && input.controller !== this.controller_) { return null }
            return m('option', {
              key: input.id,
              value: input.id,
              selected: this.point_.side_a_open_sensor === input.id
            }, input.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      m('h6.card-title.mt-3', 'Сторона B'),

      // Terra
      m('.input-group.mb-1', [
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Территория')),
        m('input.form-control', {
          id: `${this.point_.uuid}_terra_b_input`,
          type: 'text',
          value: this.side_b_terra_,
          oninput: m.withAttr('value', value => {
            this.side_b_terra_ = value
            this.point_.side_b_terra = `${value}:${this.side_b_floor_}:${this.side_b_building_}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          })
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_b_input`,
          type: 'text',
          value: this.side_b_floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (Number.isNaN(floor)) { this.side_b_floor_ = '' } else { this.side_b_floor_ = floor.toString() }
            this.point_.side_b_terra = `${this.side_b_terra_}:${this.side_b_floor_}:${this.side_b_building_}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m('input.form-control', {
          id: `${this.point_.uuid}_building_b_input`,
          type: 'text',
          value: this.side_b_building_,
          oninput: m.withAttr('value', value => {
            this.side_b_building_ = value
            this.point_.side_b_terra = `${this.side_b_terra_}:${this.side_b_floor_}:${value}`
            if (this.point_.side_b_terra === '::') { this.point_.side_b_terra = '' }
          })
        })
      ]),

      // APB
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('.input-group-text', [
          'АПБ', m('span.font-weight-bold.ml-1', ` ${this.point_.side_b_terra.split(':', 1)[0]} -> ${this.point_.side_a_terra.split(':', 1)[0]}`)
        ])),
        m('select.custom-select', {
          value: this.point_.side_b_apb,
          oninput: m.withAttr('value', value => {
              this.point_.side_b_apb = value === 'true'
            })
          }, [
            m('option', { value: 'false', selected: !this.point_.side_b_apb }, 'Выключен'),
            m('option', { value: 'true', selected: this.point_.side_b_apb }, 'Включен')
          ])
      ]),

      // Reader
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_b_reader_select',
          class: this.point_.side_b_reader && this.readers_.find(reader => reader.id === this.point_.side_b_reader) === undefined ? 'is-invalid' : '',
          value: this.point_.side_b_reader,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_b_reader = value
            this.setControllerFromDevice(value)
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
              value: reader.id
            }, reader.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // Lock
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Реле замка')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_b_lock_select',
          class: this.point_.side_b_lock && this.locks_.find(lock => lock.id === this.point_.side_b_lock) === undefined ? 'is-invalid' : '',
          value: this.point_.side_b_lock,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_b_lock = value
            this.setControllerFromDevice(value)
            if (value && this.point_.side_a_lock === value) {
              this.point_.side_a_lock = ''
            }
          }
        }, [
          m('option', { value: '', selected: this.point_.side_b_lock === '' }, ''),
          this.locks_.map(lock => {
            if (this.controller_ && lock.controller !== this.controller_) { return null }
            return m('option', {
              key: lock.id,
              value: lock.id,
              selected: this.point_.side_b_lock === lock.id
            }, lock.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // Open sensor
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', 'Датчик положения двери')),
        m('select.custom-select', {
          id: this.point_.uuid + '_side_b_open_sensor_select',
          class: this.point_.side_b_open_sensor && this.inputs_.find(input => input.id === this.point_.side_b_open_sensor) === undefined ? 'is-invalid' : '',
          value: this.point_.side_b_open_sensor,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.side_b_open_sensor = value
            this.setControllerFromDevice(value)
            // Remove collisions with other sensor and remote button
            if (value && this.point_.side_a_open_sensor === value) {
              this.point_.side_a_open_sensor = ''
            }
            if (value && this.point_.remote_button === value) {
              this.point_.remote_button = ''
            }
          }
        }, [
          m('option', { value: '', selected: this.point_.side_b_open_sensor === '' }, ''),
          this.inputs_.map(input => {
            if (this.controller_ && input.controller !== this.controller_) { return null }
            return m('option', {
              key: input.id,
              value: input.id,
              selected: this.point_.side_b_open_sensor === input.id
            }, input.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ])
    ])
  }
}
