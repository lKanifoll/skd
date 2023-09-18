// import m from 'mithril'
// import AbstractAccessPoint from './abstract-access-point'
// import DropdownInput from '../dropdown-input'
// import AccessPoints from '../../models/access-point-v2/access-point'
// import DeviceModel from '../../models/device'
//
// export default class LiftAccessPoint extends AbstractAccessPoint {
//   oninit(vnode) {
//     super.oninit(vnode)
//     const split = this.point_.terra.split(':', 3)
//     this.zone_ = split[0] || ''
//     this.floor_ = split[1] || ''
//     this.building_ = split[2] || ''
//   }
//
//   validate() {
//     let ok = super.validate()
//
//     if (this.floor_ !== '' && Number.isNaN(parseInt(this.floor_, 10))) {
//       document.getElementById(`${this.point_.uuid}_floor_input`).classList.add('is-invalid')
//       ok = false
//     }
//
//     if (this.point_.reader && this.readers_.find(reader => reader.id === this.point_.reader) === undefined) {
//       return false
//     }
//
//     if (this.point_.button && this.inputs_.find(button => button.id === this.point_.button) === undefined) {
//       return false
//     }
//
//     return ok
//   }
//
//   async cloneModel(name, controller) {
//     const point = AccessPointsFactory.createNew(this.point_.type)
//     point.name = name
//     point.terra = this.point_.terra
//     point.privilege = this.point_.privilege
//     point.state = this.point_.state
//     point.identification_method = this.point_.identification_method
//     this.cloneExtParams(point)
//
//     const devs = ['reader', 'button', 'lock', 'open_sensor', 'remote_button']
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
//   componentCreateFloorBtn() {
//     return m('div', {
//       class: 'btn btn-outline-success access-point-lift_btn-create',
//       onclick: () => {
//       }
//     }, 'Добавить этаж')
//   }
//
//   componentFloor() {
//
//   }
//
//   componentSelectButton() {
//     m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_button_select`,
//         class: this.point_.button && this.inputs_.find(input => input.id === this.point_.button) === undefined ? 'is-invalid' : '',
//         value: this.point_.button,
//         onchange: event => {
//           const value = event.target.value
//           event.target.classList.remove('is-invalid')
//
//           this.point_.button = value
//           this.setControllerFromDevice(value)
//           // Remove collisions with remote button and open sensor
//           if (this.point_.remote_button && this.point_.button === this.point_.remote_button) {
//             this.point_.remote_button = ''
//           }
//           if (this.point_.open_sensor && this.point_.button === this.point_.open_sensor) {
//             this.point_.open_sensor = ''
//           }
//         }
//       }, [
//         m('option', { value: '', selected: this.point_.button === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_.button === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   createInputs() {
//     return m('div', [
//       this.createTypeInput(),
//       this.createTextFieldsInputs(),
//
//       // Territory inputs
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Зона')),
//         m(DropdownInput, {
//           values: this.zonesDir_,
//           current_value: this.zone_,
//           on_input_cb: value => {
//             this.zone_ = value
//             this.point_.terra = `${this.zone_}:${this.floor_}:${this.building_}`
//             if (this.point_.terra === '::') { this.point_.terra = '' }
//           },
//           accept_new_values: true
//         }),
//         m('.input-group-prepend.border-left-0', m('span.input-group-text', 'Этаж')),
//         m('input.form-control', {
//           id: `${this.point_.uuid}_floor_input`,
//           type: 'text',
//           value: this.floor_,
//           oninput: event => {
//             const floor = Number.parseInt(event.target.value, 10)
//             if (Number.isNaN(floor)) { this.floor_ = '' } else { this.floor_ = floor.toString() }
//             this.point_.terra = `${this.zone_}:${this.floor_}:${this.building_}`
//             if (this.point_.terra === '::') { this.point_.terra = '' }
//             event.target.classList.remove('is-invalid')
//           }
//         }),
//         m('.input-group-prepend', m('span.input-group-text', 'Здание')),
//         m(DropdownInput, {
//           values: this.buildingsDir_,
//           current_value: this.building_,
//           on_input_cb: value => {
//             this.building_ = value
//             this.point_.terra = `${this.zone_}:${this.floor_}:${value}`
//             if (this.point_.terra === '::') { this.point_.terra = '' }
//           },
//           accept_new_values: true
//         }),
//       ]),
//
//       // Identification method
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('.input-group-text', 'Метод идентификации')),
//         m('select.custom-select', {
//           value: this.point_.identification_method,
//           onchange: m.withAttr('value', value => { this.point_.identification_method = value })
//         }, [
//           m('option', { value: 'card', selected: this.point_.identification_method === 'card' }, 'по карте'),
//           m('option', { value: 'card_and_pin', selected: this.point_.identification_method === 'card_and_pin' }, 'по карте и пин коду'),
//           m('option', { value: 'card_or_pin', selected: this.point_.identification_method === 'card_or_pin' }, 'по карте или пин коду'),
//           m('option', { value: 'bio', selected: this.point_.side_a_identification_method === 'bio' }, 'по биометрии'),
//           m('option', { value: 'multi_factor', selected: this.point_.side_a_identification_method === 'multi_factor' }, 'многофакторная авторизация')
//         ])
//       ]),
//
//       // Controller
//       this.createControllerSelect(),
//
//       m('h6.card-title.mt-3', 'Устройства:'),
//
//       // Reader select
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_reader_select`,
//           class: this.point_.reader && this.readers_.find(reader => reader.id === this.point_.reader) === undefined ? 'is-invalid' : '',
//           value: this.point_.reader,
//           onchange: event => {
//             const value = event.target.value
//             event.target.classList.remove('is-invalid')
//             this.point_.reader = value
//             this.setControllerFromDevice(value)
//           }
//         }, [
//           m('option', { value: '' }, ''),
//           this.readers_.map(reader => {
//             if (this.controller_ && reader.controller !== this.controller_) { return null }
//             return m('option', {
//               key: reader.id,
//               value: reader.id,
//               selected: this.point_.reader === reader.id
//             }, reader.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ]),
//
//       // Button select
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Кнопка')),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_button_select`,
//           class: this.point_.button && this.inputs_.find(input => input.id === this.point_.button) === undefined ? 'is-invalid' : '',
//           value: this.point_.button,
//           onchange: event => {
//             const value = event.target.value
//             event.target.classList.remove('is-invalid')
//
//             this.point_.button = value
//             this.setControllerFromDevice(value)
//             // Remove collisions with remote button and open sensor
//             if (this.point_.remote_button && this.point_.button === this.point_.remote_button) {
//               this.point_.remote_button = ''
//             }
//             if (this.point_.open_sensor && this.point_.button === this.point_.open_sensor) {
//               this.point_.open_sensor = ''
//             }
//           }
//         }, [
//           m('option', { value: '', selected: this.point_.button === '' }, ''),
//           this.inputs_.map(input => {
//             if (this.controller_ && input.controller !== this.controller_) { return null }
//             return m('option', {
//               key: input.id,
//               value: input.id,
//               selected: this.point_.button === input.id
//             }, input.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ]),
//
//       this.createLockAndSensorInputs(),
//
//       m('.mt-1', this.createRemoteButtonSelect()),
//       this.componentCreateFloorBtn()
//     ]) // div
//   }
// }
