// import m from 'mithril'
// import TurnstileAccessPoint from './turnstile-access-point'
// import SelectInput from '../common/controls/select-input'
//
// export default class MantrapAccessPoint extends TurnstileAccessPoint {
//   constructor(vnode) {
//     super(vnode)
//     this.cardHolderType_ = 'забора'
//   }
//
//   oninit(vnode) {
//     super.oninit(vnode)
//     this.cardHolderType_ = this.point_.card_box_type === 'taking' ? 'забора' : 'возврата'
//   }
//
//   onReaderInput(side, event) {
//     const other = ['side_a', 'side_inner', 'side_b']
//     const i = other.findIndex(elem => elem === side)
//     if (i !== -1) { other.splice(i, 1) } else { other.splice(0, 3) }
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_reader`] = value
//     this.setControllerFromDevice(value)
//     other.forEach(other_side => {
//       if (value && this.point_[`${other_side}_reader`] === value) {
//         this.point_[`${other_side}_reader`] = ''
//       }
//     })
//
//     if (value && this.point_.side_b_card_box_reader === value) { this.point_.side_b_card_box_reader = '' }
//   }
//
//   onLockInupt(side, event) {
//     super.onLockInupt(side, event)
//     const value = event.target.value
//     if (!value) { return }
//
//     if (this.point_.side_b_card_box_lock === value) { this.point_.side_b_card_box_lock = '' }
//     if (this.point_.access_confirmed_relay === value) { this.point_.access_confirmed_relay = '' }
//     if (this.point_.busy_indication_relay === value) { this.point_.busy_indication_relay = '' }
//   }
//
//   onConfirmRelayInput(value) {
//     if (!value) { return }
//
//     if (this.point_.side_b_lock === value) { this.point_.side_b_lock = '' }
//     if (this.point_.side_a_lock === value) { this.point_.side_a_lock = '' }
//     if (this.point_.side_b_card_box_lock === value) { this.point_.side_b_card_box_lock = '' }
//     if (this.point_.busy_indication_relay === value) { this.point_.busy_indication_relay = '' }
//   }
//
//   onBusyRelayInput(value) {
//     if (!value) { return }
//
//     if (this.point_.side_b_lock === value) { this.point_.side_b_lock = '' }
//     if (this.point_.side_a_lock === value) { this.point_.side_a_lock = '' }
//     if (this.point_.side_b_card_box_lock === value) { this.point_.side_b_card_box_lock = '' }
//     if (this.point_.access_confirmed_relay === value) { this.point_.access_confirmed_relay = '' }
//   }
//
//   onOpenSensorInput(side, event) {
//     const other = ['side_a', 'side_inner', 'side_b']
//     const i = other.findIndex(elem => elem === side)
//     if (i !== -1) { other.splice(i, 1) } else { other.splice(0, 3) }
//
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_[`${side}_open_sensor`] = value
//     this.setControllerFromDevice(value)
//     // Remove collisions with other sensor and remote button
//     if (value) {
//       other.forEach(other_side => {
//         if (value && this.point_[`${other_side}_open_sensor`] === value) {
//           this.point_[`${other_side}_open_sensor`] = ''
//         }
//       })
//     }
//   }
//
//   onCardBoxReaderInput(event) {
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_.side_b_card_box_reader = value
//     this.setControllerFromDevice(value)
//     if (value) {
//       if (this.point_.side_a_reader === value) { this.point_.side_a_reader = '' } else if (this.point_.side_b_reader === value) { this.point_.side_b_reader = '' }
//     }
//   }
//
//   onCardBoxRelayInput(event) {
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_.side_b_card_box_lock = value
//     this.setControllerFromDevice(value)
//     if (value) {
//       if (this.point_.side_a_lock === value) { this.point_.side_a_lock = '' } else if (this.point_.side_b_lock === value) { this.point_.side_b_lock = '' }
//     }
//   }
//
//   onCardBoxSensorInput(event) {
//     const value = event.target.value
//     event.target.classList.remove('is-invalid')
//
//     this.point_.side_b_card_box_sensor = value
//     this.setControllerFromDevice(value)
//     if (value) {
//       if (this.point_.side_a_open_sensor === value) { this.point_.side_a_open_sensor = '' } else if (this.point_.side_b_open_sensor === value) { this.point_.side_b_open_sensor = '' }
//     }
//   }
//
//   createInternalSensor(side) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', 'Датчик прохода')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${side}_sensor_select`,
//         class: this.point_[`${side}_sensor`] && this.inputs_.find(input => input.id === this.point_[`${side}_sensor`]) === undefined ? 'is-invalid' : '',
//         value: this.point_[`${side}_sensor`],
//         onchange: event => this.onOpenSensorInput(side, event)
//       }, [
//         m('option', { value: '', selected: this.point_[`${side}_sensor`] === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_[`${side}_sensor`] === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   validate() {
//     const ok = super.validate()
//
//     if (this.point_.side_b_card_box_reader && this.readers_.find(reader => reader.id === this.point_.side_b_card_box_reader) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_b_card_box_lock && this.locks_.find(lock => lock.id === this.point_.side_b_card_box_lock) === undefined) {
//       return false
//     }
//
//     if (this.point_.side_b_card_box_sensor && this.inputs_.find(input => input.id === this.point_.side_b_card_box_sensor) === undefined) {
//       return false
//     }
//
//     return ok
//   }
//
//   createInputs() {
//     return m('', [
//       this.createTypeInput(),
//       this.createTextFieldsInputs(),
//       m('.mt-1', this.createControllerSelect()),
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
//       m('.card-title.mt-2', m('span.text-muted', 'Внутри кабинки')),
//       this.createReader('side_inner'),
//       this.createOpenSensor('side_inner'),
//
//       m(SelectInput, {
//         name: 'Реле подтверждения прохода',
//         model: this.point_,
//         model_prop: 'access_confirmed_relay',
//         options: [{ value: '', name: '' }, ...this.locks_.filter(lock => !this.controller_ || this.controller_ === lock.controller).map(lock => ({ value: lock.id, name: lock.description }))],
//         onchange: (_model, value) => { this.onConfirmRelayInput(value) },
//         css_class: 'mb-1'
//       }),
//
//       m(SelectInput, {
//         name: 'Реле индикации занятости',
//         model: this.point_,
//         model_prop: 'busy_indication_relay',
//         options: [{ value: '', name: '' }, ...this.locks_.filter(lock => !this.controller_ || this.controller_ === lock.controller).map(lock => ({ value: lock.id, name: lock.description }))],
//         onchange: (_model, value) => { this.onBusyRelayInput(value) },
//         css_class: 'mb-1'
//       }),
//
//       this.point_.mode === '3_buttons' ? this.createRemoteButton('inside', 'Кнопка подтверждения') : null,
//       this.createIdentificationMethod('side_inner'),
//
//       m('h6.card-title.mt-3', 'Сторона B'),
//
//       this.createTerra('side_b'),
//       this.createApb('side_b'),
//       this.createReader('side_b'),
//       this.createLock('side_b'),
//       this.createOpenSensor('side_b'),
//       this.createRemoteButton('side_b'),
//       this.createIdentificationMethod('side_b'),
//
//       // Card box
//       m('.card-title.mt-2', m('span.text-muted', 'Картоприёмник')),
//
//       // Type
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Тип')),
//         m('select.custom-select', {
//           value: this.point_.card_box_type,
//           onchange: m.withAttr('value', value => {
//             this.point_.card_box_type = value
//             this.cardHolderType_ = value === 'taking' ? 'забора' : 'возврата'
//           })
//         }, [
//           m('option', { value: 'taking', selected: this.point_.card_box_type === 'taking' }, 'с забором карты'),
//           m('option', { value: 'returning', selected: this.point_.card_box_type === 'returning' }, 'с возвратом карты')
//         ])
//       ]),
//
//       // Reader
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Считыватель')),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_side_b_card_box_reader`,
//           class: this.point_.side_b_card_box_reader && this.readers_.find(reader => reader.id === this.point_.side_b_card_box_reader) === undefined ? 'is-invalid' : '',
//           value: this.point_.side_b_card_box_reader,
//           onchange: event => this.onCardBoxReaderInput(event)
//         }, [
//           m('option', { selected: this.point_.side_b_card_box_reader === '', value: '' }, ''),
//           this.readers_.map(reader => {
//             if (this.controller_ && reader.controller !== this.controller_) { return null }
//             return m('option', {
//               selected: this.point_.side_b_card_box_reader === reader.id,
//               value: reader.id
//             }, reader.description)
//           })
//         ])
//       ]),
//
//       // Relay
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', `Реле ${this.cardHolderType_}`)),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_side_b_card_box_lock`,
//           class: this.point_.side_b_card_box_lock && this.locks_.find(lock => lock.id === this.point_.side_b_card_box_lock) === undefined ? 'is-invalid' : '',
//           value: this.point_.side_b_card_box_lock,
//           onchange: event => this.onCardBoxRelayInput(event)
//         }, [
//           m('option', { value: '', selected: this.point_.side_b_card_box_lock === '' }, ''),
//           this.locks_.map(lock => {
//             if (this.controller_ && lock.controller !== this.controller_) { return null }
//             return m('option', {
//               key: lock.id,
//               value: lock.id,
//               selected: this.point_.side_b_card_box_lock === lock.id
//             }, lock.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ]),
//
//       // Sensor
//       m('.input-group', [
//         m('.input-group-prepend', m('span.input-group-text', `Датчик ${this.cardHolderType_} карты`)),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_side_b_card_box_sensor`,
//           class: this.point_.side_b_card_box_sensor && this.inputs_.find(input => input.id === this.point_.side_b_card_box_sensor) === undefined ? 'is-invalid' : '',
//           onchange: event => this.onCardBoxSensorInput(event)
//         }, [
//           m('option', { value: '', selected: this.point_.side_b_card_box_sensor === '' }, ''),
//           this.inputs_.map(input => {
//             if (this.controller_ && input.controller !== this.controller_) { return null }
//             return m('option', {
//               key: input.id,
//               value: input.id,
//               selected: this.point_.side_b_card_box_sensor === input.id
//             }, input.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ]),
//
//       // Card holder
//     ])
//   }
// }
