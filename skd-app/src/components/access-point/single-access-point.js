'use strict'
import m from 'mithril'
import AbstractAccessPoint from './abstract-access-point'
import DropdownInput from '../dropdown-input'
import jquery from 'jquery'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import DeviceModel from '../../models/device'

export default class SingleAccessPoint extends AbstractAccessPoint {
  constructor(vnode) {
    super(vnode)
  }

  oninit(vnode) {
    super.oninit(vnode)
    const split = this.point_.terra.split(':', 3)
    this.zone_ = split[0] || ''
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

    if (this.point_.button && this.inputs_.find(button => button.id === this.point_.button) === undefined) {
      return false
    }

    return ok
  }

  onClone() {
    const element = document.getElementById(`${this.point_.uuid}_clone_dialog_container`)
    const controllers = this.controllers_.filter(ctl => ctl !== this.controller_)
    let name = `Сделана на основе "${this.point_.name}"`
    let controller = controllers.length ? controllers[0] : ''

    m.mount(element, { oncreate: () => jquery(`#${this.point_.uuid}_clone_dialog`).modal('show'), view: () => {
      return m('.modal', { tabindex: '-1', role: 'dialog', id: `${this.point_.uuid}_clone_dialog` }, [
        m('.modal-dialog', { role: 'document' }, [
          m('.modal-content', [
            m('.modal-header', [
              m('h5.modal-title', `Сделать новую точку на основе "${this.point_.name}"`),
              m('button.close', { 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
            ]),
            m('.modal-body', [

              // Set name to new point
              m('.input-group.mb-1', [
                m('.input-group-prepend', m('span.input-group-text', 'Имя')),
                m('input.form-control', {
                  type: 'text',
                  value: name,
                  oninput: m.withAttr('value', value => name = value)
                })
              ]),

              // Select controller to get devices from
              m('.input-group', [
                m('.input-group-prepend', m('span.input-group-text', 'Контроллер')),
                m('select.custom-select', {
                  value: controller,
                  onchange: m.withAttr('value', value => controller = value)
                }, controllers.map(ctl => m('option', { key: ctl, value: ctl, selected: ctl === controller }, ctl)))
              ]),
            ]), //body
            m('.modal-footer', [
              m('button.btn.btn-outline-secondary', { type: 'button', 'data-dismiss': 'modal' }, 'Отмена'),
              m('button.btn.btn-outline-primary', { type: 'button', onclick: this.cloneAccessPoint.bind(this, name, controller) }, 'Создать')
            ])
          ]) // content
        ]) // dialog
      ])
    } })
  }

  async cloneAccessPoint(name, controller) {
    jquery(`#${this.point_.uuid}_clone_dialog`).modal('hide')
    const point = AccessPointsFactory.createNew(this.point_.type)
    point.name = name
    point.terra = this.point_.terra
    point.privilege = this.point_.privilege
    point.identification_method = this.point_.identification_method

    const devs = ['reader', 'button', 'lock', 'open_sensor']
    let mainDev = ''
    for (let dev of devs) {
      const sub = this.point_[dev]
      if (!sub) { continue }
      const id = sub.split(':')[0]
      if (mainDev && mainDev !== id) { mainDev = ''; break }
      mainDev = id
    }

    try {
      if (mainDev) {
        const device = await DeviceModel.load(mainDev)
        if (device.model_name.toLocaleLowerCase().indexOf('str20-ip') !== -1) {
          let num = Number.parseInt(device.address.charAt(device.address.length - 1), 10)
          const addr = device.address.substr(0, device.address.length - 1) + num.toString()
          const next = await DeviceModel.findByAddr(controller, addr)
          if (next) {
            for (let dev of devs) {
              const sub = this.point_[dev]
              if (!sub) { continue }
              const subAddr = sub.split(':')[1]
              if (next.hasSubdevice(subAddr)) { point[dev] = next.uuid + ':' + subAddr }
            }
          }
        }
      }
    } catch (err) { /**/ }

    this.onClone_(point)
  }

  createInputs() {
    return m('div', [
      this.createTypeInput(),
      this.createTextFieldsInputs(),

      // Territory inputs
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Зона')),
        m(DropdownInput, {
          values: this.zonesDir_,
          current_value: this.zone_,
          on_input_cb: value => {
            this.zone_ = value,
            this.point_.terra = `${this.zone_}:${this.floor_}:${this.building_}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
          },
          accept_new_values: true
        }),
        m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Этаж')),
        m('input.form-control', {
          id: `${this.point_.uuid}_floor_input`,
          type: 'text',
          value: this.floor_,
          oninput: event => {
            const floor = parseInt(event.target.value, 10)
            if (isNaN(floor)) { this.floor_ = '' } else { this.floor_ = floor.toString() }
            this.point_.terra = `${this.zone_}:${this.floor_}:${this.building_}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
            event.target.classList.remove('is-invalid')
          }
        }),
        m('.input-group-prepend', m('span.input-group-text', 'Здание')),
        m(DropdownInput, {
          values: this.buildingsDir_,
          current_value: this.building_,
          on_input_cb: value => {
            this.building_ = value
            this.point_.terra = `${this.zone_}:${this.floor_}:${value}`
            if (this.point_.terra === '::') { this.point_.terra = '' }
          },
          accept_new_values: true
        }),
      ]),

      // Identification method
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('.input-group-text', 'Метод идентификации')),
        m('select.custom-select', {
          value: this.point_.identification_method,
          oninput: m.withAttr('value', value => this.point_.identification_method = value)
        }, [
          m('option', { value: 'card', selected: this.point_.identification_method === 'card' }, 'по карте'),
          m('option', { value: 'card_and_pin', selected: this.point_.identification_method === 'card_and_pin' }, 'по карте и пин коду'),
          m('option', { value: 'card_or_pin', selected: this.point_.identification_method === 'card_or_pin' }, 'по карте или пин коду'),
        ])
      ]),

      // Controller
      this.createControllerSelect(),

      m('h6.card-title.mt-3', 'Устройства:'),

      // Reader select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
        m('select.custom-select', {
          id: this.point_.uuid + '_reader_select',
          class: this.point_.reader && this.readers_.find(reader => reader.id === this.point_.reader) === undefined ? 'is-invalid' : '',
          value: this.point_.reader,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')
            this.point_.reader = value
            this.setControllerFromDevice(value)
          }
        }, [
          m('option', { value: '' }, ''),
          this.readers_.map(reader => {
            if (this.controller_ && reader.controller !== this.controller_) { return null }
            return m('option', {
              key: reader.id,
              value: reader.id,
              selected: this.point_.reader === reader.id
            }, reader.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      // Button select
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
        m('select.custom-select', {
          id: this.point_.uuid + '_button_select',
          class: this.point_.button && this.inputs_.find(input => input.id === this.point_.button) === undefined ? 'is-invalid' : '',
          value: this.point_.button,
          oninput: event => {
            const value = event.target.value
            event.target.classList.remove('is-invalid')

            this.point_.button = value
            this.setControllerFromDevice(value)
            // Remove collisions with remote button and open sensor
            if (this.point_.remote_button && this.point_.button === this.point_.remote_button) {
              this.point_.remote_button = ''
            }
            if (this.point_.open_sensor && this.point_.button === this.point_.open_sensor) {
              this.point_.open_sensor = ''
            }
          }
        }, [
          m('option', { value: '', selected: this.point_.button === '' }, ''),
          this.inputs_.map(input => {
            if (this.controller_ && input.controller !== this.controller_) { return null }
            return m('option', {
              key: input.id,
              value: input.id,
              selected: this.point_.button === input.id
            }, input.description)
          })
        ]),
        m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
      ]),

      this.createLockAndSensorInputs(),

      m('.mt-1', this.createRemoteButtonSelect())
    ]) // div
  }
}
