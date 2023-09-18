// import m from 'mithril'
// import AbstractAccessPoint from './abstract-access-point'
// import DropdownInput from '../dropdown-input'
// import AccessPoints from '../../models/access-point-v2/access-point'
// import DeviceModel from '../../models/device'
//
// export default class TurnstileAccessPoint extends AbstractAccessPoint {
//   oninit(vnode) {
//     super.oninit(vnode)
//     let split = this.point_.side_a_terra.split(':', 3)
//     this.side_a_zone_ = split[0] || ''
//     this.side_a_floor_ = split[1] || ''
//     this.side_a_building_ = split[2] || ''
//
//     split = this.point_.side_b_terra.split(':', 3)
//     this.side_b_zone_ = split[0] || ''
//     this.side_b_floor_ = split[1] || ''
//     this.side_b_building_ = split[2] || ''
//   }
//
//   validate() {
//     const ok = super.validate()
//
//     if (this.point_.side_a_reader && this.readers_.find(reader => reader.id === this.point_.side_a_reader) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_b_reader && this.readers_.find(reader => reader.id === this.point_.side_b_reader) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_a_lock && this.locks_.find(lock => lock.id === this.point_.side_a_lock) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_b_lock && this.locks_.find(lock => lock.id === this.point_.side_b_lock) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_a_open_senlsor && this.inputs_.find(input => input.id === this.point_.side_a_open_sensor) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_b_open_sensor && this.inputs_.find(input => input.id === this.point_.side_b_open_sensor) === undefined) {
//       return false
//     }
//
//     return ok
//   }
//
//   async cloneModel(name, controller) {
//     const point = AccessPointsFactory.createNew(this.point_.type)
//     point.name = name
//     const fields = ['state', 'privilege', 'side_a_terra', 'side_b_terra', 'side_a_identification_method', 'side_b_identification_method', 'side_a_apb', 'side_b_apb']
//     fields.forEach(field => { point[field] = this.point_[field] })
//     this.cloneExtParams(point)
//     const devs = ['side_a_reader', 'side_b_reader', 'side_a_lock', 'side_b_lock', 'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button', 'side_b_remote_button']
//     let mainDev = ''
//     for (const dev of devs) {
//       const sub = this.point_[dev]
//       if (!sub) { continue }
//       const id = sub.split(':')[0]
//       if (mainDev && mainDev !== id) { mainDev = ''; break }
//       mainDev = id
//     }
//
//     try {
//       if (mainDev) {
//         const device = await DeviceModel.load(mainDev)
//         if (device.model_name.toLocaleLowerCase().indexOf('str1-ap') !== -1) {
//           let num = Number.parseInt(device.address.charAt(device.address.length - 1), 10)
//           if (controller === this.controller_) { ++num }
//           const addr = device.address.substr(0, device.address.length - 1) + num.toString()
//           const next = await DeviceModel.findByAddr(controller, addr)
//           if (next) {
//             for (const dev of devs) {
//               const sub = this.point_[dev]
//               if (!sub) { continue }
//               const subAddr = sub.split(':')[1]
//               if (next.hasSubdevice(subAddr)) { point[dev] = `${next.uuid}:${subAddr}` }
//             }
//           }
//         }
//       }
//     } catch (err) { /**/ }
//
//     this.onClone_(point)
//   }
//
//   createTerra(side) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Зона')),
//       m(DropdownInput, {
//         values: this.zonesDir_,
//         current_value: this[`${side}_zone_`],
//         accept_new_values: true,
//         on_input_cb: value => {
//           this[`${side}_zone_`] = value
//           this.point_[`${side}_terra`] = `${value}:${this[`${side}_floor_`]}:${this[`${side}_building_`]}`
//           if (this.point_[`${side}_terra`] === '::') { this.point_[`${side}_terra`] = '' }
//         }
//       }),
//       m('.input-group-prepend', m('span.input-group-text', 'Этаж')),
//       m('input.form-control', {
//         id: `${this.point_.uuid}_${side}_floor_input`,
//         type: 'text',
//         value: this[`${side}_floor_`],
//         oninput: event => {
//           const floor = Number.parseInt(event.target.value, 10)
//           if (Number.isNaN(floor)) { this[`${side}_floor_`] = '' } else { this[`${side}_floor_`] = floor.toString() }
//           this.point_[`${side}_terra`] = `${this[`${side}_zone_`]}:${this[`${side}_floor_`]}:${this[`${side}_building_`]}`
//           if (this.point_[`${side}_terra`] === '::') { this.point_[`${side}_terra`] = '' }
//         }
//       }),
//       m('.input-group-prepend', m('span.input-group-text', 'Здание')),
//       m(DropdownInput, {
//         values: this.buildingsDir_,
//         current_value: this[`${side}_building_`],
//         accept_new_values: true,
//         on_input_cb: value => {
//           this[`${side}_building_`] = value
//           this.point_[`${side}_terra`] = `${this[`${side}_zone_`]}:${this[`${side}_floor_`]}:${value}`
//           if (this.point_[`${side}_terra`] === '::') { this.point_[`${side}_terra`] = '' }
//         }
//       })
//     ])
//   }
//
//   createApb(side) {
//     const other = side === 'side_a' ? 'side_b' : 'side_a'
//
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('.input-group-text', [
//         'Зональный контроль', m('span.font-weight-bold.ml-1', ` ${this.point_[`${side}_terra`].split(':', 1)[0]} -> ${this.point_[`${other}_terra`].split(':', 1)[0]}`)
//       ])),
//       m('select.custom-select', {
//         value: this.point_[`${side}_apb`],
//         onchange: m.withAttr('value', value => {
//           this.point_[`${side}_apb`] = value === 'true'
//         })
//       }, [
//         m('option', { value: 'false', selected: !this.point_[`${side}_apb`] }, 'Выключен'),
//         m('option', { value: 'true', selected: this.point_[`${side}_apb`] }, 'Включен')
//       ])
//     ])
//   }
//
//   onReaderInput(side, event) {
//     const other = side === 'side_a' ? 'side_b' : 'side_a'
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_reader`] = value
//     this.setControllerFromDevice(value)
//     if (value && this.point_[`${other}_reader`] === value) {
//       this.point_[`${other}_reader`] = ''
//     }
//   }
//
//   createReader(side) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${side}_reader_select`,
//         class: this.point_[`${side}_reader`] && this.readers_.find(reader => reader.id === this.point_[`${side}_reader`]) === undefined ? 'is-invalid' : '',
//         value: this.point_[`${side}_reader`],
//         onchange: event => this.onReaderInput(side, event)
//       }, [
//         m('option', { selected: this.point_[`${side}_reader`] === '', value: '' }, ''),
//         this.readers_.map(reader => {
//           if (this.controller_ && reader.controller !== this.controller_) { return null }
//           return m('option', {
//             selected: this.point_[`${side}_reader`] === reader.id,
//             value: reader.id
//           }, reader.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   onLockInupt(side, event) {
//     const other = side === 'side_a' ? 'side_b' : 'side_a'
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_lock`] = value
//     this.setControllerFromDevice(value)
//     if (value && this.point_[`${other}_lock`] === value) {
//       this.point_[`${other}_lock`] = ''
//     }
//   }
//
//   createLock(side) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', 'Реле замка')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${side}_lock_select`,
//         class: this.point_[`${side}_lock`] && this.locks_.find(lock => lock.id === this.point_[`${side}_lock`]) === undefined ? 'is-invalid' : '',
//         value: this.point_[`${side}_lock`],
//         onchange: event => this.onLockInupt(side, event)
//       }, [
//         m('option', { value: '', selected: this.point_[`${side}_lock`] === '' }, ''),
//         this.locks_.map(lock => {
//           if (this.controller_ && lock.controller !== this.controller_) { return null }
//           return m('option', {
//             key: lock.id,
//             value: lock.id,
//             selected: this.point_[`${side}_lock`] === lock.id
//           }, lock.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   onOpenSensorInput(side, event) {
//     const other = side === 'side_a' ? 'side_b' : 'side_a'
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_open_sensor`] = value
//     this.setControllerFromDevice(value)
//     // Remove collisions with other sensor and remote button
//     if (value) {
//       if (this.point_[`${other}_open_sensor`] === value) {
//         this.point_[`${other}_open_sensor`] = ''
//       } else if (this.point_.side_a_remote_button === value) {
//         this.point_.side_a_remote_button = ''
//       } else if (this.point_.side_b_remote_button === value) {
//         this.point_.side_b_remote_button = ''
//       } else if (this.point_.side_b_card_box_sensor === value) {
//         this.point_.side_b_card_box_sensor = ''
//       }
//     }
//   }
//
//   createOpenSensor(side) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', 'Датчик прохода')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${side}_open_sensor_select`,
//         class: this.point_[`${side}_open_sensor`] && this.inputs_.find(input => input.id === this.point_[`${side}_open_sensor`]) === undefined ? 'is-invalid' : '',
//         value: this.point_[`${side}_open_sensor`],
//         onchange: event => this.onOpenSensorInput(side, event)
//       }, [
//         m('option', { value: '', selected: this.point_[`${side}_open_sensor`] === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_[`${side}_open_sensor`] === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   onRemoteButtonInput(side, event) {
//     const other = side === 'side_a' ? 'side_b' : 'side_a'
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_remote_button`] = value
//     this.setControllerFromDevice(value)
//     // Remove collisions with buttons and sensors
//     if (value) {
//       if (this.point_.side_a_open_sensor === value) {
//         this.point_.side_a_open_sensor = ''
//       } else if (this.point_.side_b_open_sensor === value) {
//         this.point_.side_b_open_sensor = ''
//       } else if (this.point_.side_b_card_box_sensor === value) {
//         this.point_.side_b_card_box_sensor = ''
//       } else if (this.point_[`${other}_remote_button`] === value) {
//         this.point_[`${other}_remote_button`] = ''
//       } else if (this.point_.side_b_open_sensor === value) {
//         this.poin_.side_b_open_sensor = ''
//       }
//     }
//   }
//
//   createRemoteButton(side, title = 'Кнопка удалённого открытия') {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', title)),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${side}_remote_button_select`,
//         class: this.point_[`${side}_remote_button`] && !this.inputs_.find(input => input.id === this.point_[`${side}_remote_button`]) ? 'is-invalid' : '',
//         value: this.point_[`${side}_remote_button`],
//         onchange: event => this.onRemoteButtonInput(side, event)
//       }, [
//         m('option', { value: '', selected: this.point_[`${side}_remote_button`] === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_[`${side}_remote_button`] === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   createIdentificationMethod(side) {
//     return m('.input-group.mb-4', [
//       m('.input-group-prepend', m('.input-group-text', 'Метод идентификации')),
//       m('select.custom-select', {
//         value: this.point_[`${side}_identification_method`],
//         onchange: event => { this.point_[`${side}_identification_method`] = event.target.value }
//       }, [
//         m('option', { value: 'card', selected: this.point_[`${side}_identification_method`] === 'card' }, 'по карте'),
//         m('option', { value: 'card_and_pin', selected: this.point_[`${side}_identification_method`] === 'card_and_pin' }, 'по карте и пин коду'),
//         m('option', { value: 'card_or_pin', selected: this.point_[`${side}_identification_method`] === 'card_or_pin' }, 'по карте или пин коду'),
//         m('option', { value: 'bio', selected: this.point_.side_b_identification_method === 'bio' }, 'по биометрии'),
//         m('option', { value: 'multi_factor', selected: this.point_.side_a_identification_method === 'multi_factor' }, 'многофакторная авторизация')
//       ])
//     ])
//   }
//
//   createInputs() {
//     return m('div', [
//       this.createTypeInput(),
//       this.createTextFieldsInputs(),
//       this.createRemoteButton('inside', 'Кнопка подтверждения'),
//       m('.mt-1', this.createControllerSelect()),
//
//       m('h6.card-title.mt-3', 'Сторона А'),
//
//       this.createTerra('side_a'),
//       this.createApb('side_a'),
//       this.createReader('side_a'),
//       this.createLock('side_a'),
//       this.createOpenSensor('side_a'),
//       this.createRemoteButton('side_a'),
//       this.createIdentificationMethod('side_a'),
//
//       m('h6.card-title.mt-3', 'Сторона B'),
//
//       this.createTerra('side_b'),
//       this.createApb('side_b'),
//       this.createReader('side_b'),
//       this.createLock('side_b'),
//       this.createOpenSensor('side_b'),
//       this.createRemoteButton('side_b'),
//       this.createIdentificationMethod('side_b')
//     ])
//   }
// }
