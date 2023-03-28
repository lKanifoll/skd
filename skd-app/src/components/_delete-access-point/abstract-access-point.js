// import m from 'mithril'
// import jquery from 'jquery'
// import Status from '../status'
// import AbstractAccessPointModel from '../../models/access-point/abstract-access-point'
// import ConfirmDialog from '../common/confirm-dialog'
// import DropdownInputSearch from '../dropdown-input-search'
// import AccessPointCloneDialog from './access-point-clone-dialog'
//
// const supportedDevices = [
//   'button', 'remote_button', 'lock', 'reader', 'open_sensor', 'side_a_reader', 'side_b_reader', 'side_inner_reader',
//   'side_inner_open_sensor', 'side_a_lock', 'side_b_lock', 'side_a_open_sensor', 'side_b_open_sensor', 'side_a_remote_button',
//   'side_b_remote_button', 'inside_remote_button', 'deny_remote_button', 'side_b_card_box_reader', 'side_b_card_box_lock', 'side_b_card_box_sensor',
//   'up_lock', 'down_lock', 'side_a_sensor', 'side_b_sensor'
// ]
//
// class AbstractAccessPoint {
//   constructor() {
//     this.fields_ = [{
//       prop: 'name',
//       prop_name: 'Имя',
//       placeholder: 'Введите имя',
//       oninput: event => {
//         this.point_.name = event.target.value
//         event.target.classList.remove('is-invalid')
//       }
//     }, {
//       prop: 'privilege',
//       prop_name: 'Уровень привилегий',
//       placeholder: 'Введите минимальный уровень привилегий',
//       oninput: event => {
//         const priv = Number.parseInt(event.target.value, 10)
//         if (Number.isNaN(priv) || priv < 0) {
//           this.point_.privilege = ''
//           event.target.classList.add('is-invalid')
//         } else {
//           this.point_.privilege = priv
//           event.target.classList.remove('is-invalid')
//         }
//       }
//     }]
//
//     this.status_ = new Status()
//     this.mode_ = 'default'
//     this.selectedExtParam_ = ''
//
//     this.controllers_ = []
//     this.controller_ = ''
//     this.cloneDialog_ = null
//   }
//
//   oninit(vnode) {
//     this.onTypeChanged_ = vnode.attrs.on_type_changed
//     this.onModeChanged_ = vnode.attrs.on_mode_changed || (() => {})
//     this.point_ = vnode.attrs.access_point
//     this.onCreated_ = vnode.attrs.on_created_cb
//     this.onDeleted_ = vnode.attrs.on_delete_callback || (() => {})
//     this.onSave_ = vnode.attrs.on_save_callback || (() => {})
//     this.onClone_ = vnode.attrs.on_clone_callback || (() => {})
//     this.zonesDir_ = vnode.attrs.zones_dir || []
//     this.buildingsDir_ = vnode.attrs.buildings_dir || []
//
//     const checkDevice = dev => dev.access_point === '' || dev.access_point === this.point_.uuid
//
//     this.readers_ = (vnode.attrs.readers || []).filter(checkDevice)
//     this.inputs_ = (vnode.attrs.inputs || []).filter(checkDevice)
//     this.locks_ = (vnode.attrs.locks || []).filter(checkDevice)
//
//     this.extParams_ = vnode.attrs.ext_params
//     this.extParams_.descriptions.sort((dsc1, dsc2) => dsc1.sectionID - dsc2.sectionID)
//     this.extParamsTitle_ = vnode.attrs.ext_params_title
//     this.usedExtParams_ = this.point_.getUsedExtParams(this.extParams_)
//     this.unusedExtParams_ = []
//     this.extParams_.descriptions.forEach(dsc => {
//       if (this.usedExtParams_.find(used => used.name === dsc.name) === undefined) {
//         this.unusedExtParams_.push(dsc)
//       }
//     })
//
//     // Setup controller
//     this.controllers_ = vnode.attrs.controllers || []
//     this.controller_ = ''
//     for (const dev of supportedDevices) {
//       const id = this.point_[dev]
//       if (!id) { continue }
//       this.controller_ = this.getControllerByDeviceId(id) || ''
//       if (this.controller_) { break }
//     }
//   }
//
//   oncreate() {
//     m.mount(document.getElementById(`${this.point_.uuid}_status_container`), this.status_)
//   }
//
//   onupdate(vnode) {
//     if (this.point_.uuid !== vnode.attrs.access_point.uuid) {
//       this.oninit(vnode)
//       m.redraw()
//     }
//     this.zonesDir_ = vnode.attrs.zones_dir || []
//     this.buildingsDir_ = vnode.attrs.buildings_dir || []
//   }
//
//   validate() {
//     let ok = true
//     if (!this.point_.name) {
//       document.getElementById(`${this.point_.uuid}_name_input`).classList.add('is-invalid')
//       ok = false
//     }
//
//     const privilege = this.point_.privilege
//     if (privilege === '' || Number.isNaN(privilege) || privilege < 0) {
//       document.getElementById(`${this.point_.uuid}_privilege_input`).classList.add('is-invalid')
//       ok = false
//     }
//
//     if (this.point_.lock && this.locks_.find(lock => lock.id === this.point_.lock) === undefined) {
//       ok = false
//     }
//
//     if (this.point_.open_sensor && this.inputs_.find(sensor => sensor.id === this.point_.open_sensor) === undefined) {
//       ok = false
//     }
//
//     if (this.point_.remote_button && this.inputs_.find(button => button.id === this.point_.remote_button) === undefined) {
//       ok = false
//     }
//
//     // Validate ext parameters
//     this.usedExtParams_.forEach(dsc => {
//       if (dsc.type === 'integer' && Number.isNaN(parseInt(this.point_.getExtParam(dsc.name), 10))) {
//         document.getElementById(`${this.point_.uuid}_ext_param_${dsc.name}`).classList.add('is-invalid')
//         jquery(`#${this.point_.uuid}_ext_collapse`).collapse('show')
//         ok = false
//       }
//     })
//
//     // Validate that all device from one controller
//     for (const dev of supportedDevices) {
//       const id = this.point_[dev]
//       if (id && this.controller_ && this.controller_ !== this.getControllerByDeviceId(id)) {
//         document.getElementById(`${this.point_.uuid}_${dev}_select`).classList.add('is-invalid')
//         ok = false
//       }
//     }
//
//     return ok
//   }
//
//   setControllerFromDevice(id) {
//     if (!id) {
//       if (supportedDevices.every(dev => !this.point_[dev])) {
//         this.controller_ = ''
//       }
//       return
//     }
//
//     this.controller_ = this.getControllerByDeviceId(id) || ''
//   }
//
//   getControllerByDeviceId(id) {
//     let found = this.readers_.find(reader => reader.id === id)
//     if (!found) { found = this.inputs_.find(input => input.id === id) }
//     if (!found) { found = this.locks_.find(lock => lock.id === id) }
//     if (!found) { return null }
//
//     return found.controller
//   }
//
//   onCreateAccessPoint() {
//     if (!this.validate()) { return }
//
//     this.status_.clear()
//     this.point_.create()
//       .then(() => { this.onCreated_() })
//       .catch(err => {
//         if (err.status === 401) { m.route.set('/login'); return }
//         this.status_.error = `Не удалось создать точку прохода: ${err.message}`
//       })
//   }
//
//   onSaveAccessPoint() {
//     if (!this.validate()) { return }
//
//     this.status_.clear()
//     m.render(document.getElementById(`ap_save_btn_${this.point_.uuid}`), m('.spinner-grow.spinner-grow-sm'))
//     this.point_.save()
//       .then(() => {
//         m.render(document.getElementById(`ap_save_btn_${this.point_.uuid}`), m('i.far.fa-save'))
//         this.onSave_()
//       })
//       .catch(err => {
//         if (err.status === 401) { m.route.set('/login'); return }
//         this.status_.error = `Ошибка сохранения данных: ${err.message}`
//         m.render(document.getElementById(`ap_save_btn_${this.point_.uuid}`), m('i.far.fa-save'))
//       })
//   }
//
//   onDeleteAccessPoint() {
//     this.status_.clear()
//     this.point_.delete()
//       .then(() => {
//         this.onDeleted_(this.point_)
//       })
//       .catch(err => {
//         if (err.status === 401) { m.route.set('/login'); return }
//         this.status_.error = `Ошибка при удалении ${this.point_.name}: ${err.message}`
//       })
//   }
//
//   onClone() {
//     this.cloneDialog_ = m(AccessPointCloneDialog, {
//       point: this.point_,
//       controllers: this.controllers_,
//       on_submit_cb: (name, controller) => { this.cloneModel(name, controller); this.cloneDialog_ = null; m.redraw() }
//     })
//   }
//
//   cloneExtParams(point) {
//     this.usedExtParams_.forEach(param => {
//       point.setExtParam(param.name, param.value)
//     })
//   }
//
//   createTypeInput() {
//     if (this.onTypeChanged_) {
//       return [
//         m('.input-group.mb-1', [
//           m('.input-group-prepend', m('span.input-group-text', m('strong', 'Тип'))),
//           m('select.custom-select', {
//             value: this.point_.type,
//             onchange: m.withAttr('value', value => { this.onTypeChanged_(value) })
//           }, [
//             AbstractAccessPointModel.TYPES_NAMES.map(tn => m('option', { value: tn.type, selected: this.point_.type === tn.type }, tn.name))
//           ])
//         ]),
//         AbstractAccessPointModel.TYPES_NAMES.find(dsc => dsc.type === this.point_.type).mode_list.length > 1
//           ? m('.input-group.mb-1', [
//             m('.input-group-prepend', m('span.input-group-text', m('strong', 'Алгоритм'))),
//             m('select.custom-select', {
//               value: this.point_.mode,
//               onchange: m.withAttr('value', value => { this.point_.mode = value })
//             },
//             AbstractAccessPointModel.TYPES_NAMES
//               .find(dsc => dsc.type === this.point_.type).mode_list
//               .map(mn => m('option', { value: mn.mode, selected: this.mode_ === mn.mode }, mn.name)))])
//           : null]
//     }
//     // Access point type
//     return [
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Тип')),
//         m('input.form-control.text-info', {
//           type: 'text',
//           value: AbstractAccessPointModel.TYPES_NAMES.find(dsc => dsc.type === this.point_.type).name,
//           disabled: true
//         })
//       ]),
//       AbstractAccessPointModel.TYPES_NAMES.find(dsc => dsc.type === this.point_.type).mode_list.length > 1
//         ? m('.input-group.mb-1', [
//           m('.input-group-prepend', m('span.input-group-text', m('strong', 'Алгоритм'))),
//           m('select.custom-select', {
//             value: this.point_.mode,
//             onchange: m.withAttr('value', value => { this.point_.mode = value })
//           },
//           AbstractAccessPointModel.TYPES_NAMES
//             .find(dsc => dsc.type === this.point_.type).mode_list
//             .map(mn => m('option', { value: mn.mode, selected: this.mode_ === mn.mode }, mn.name)))])
//         : null]
//   }
//
//   createTextFieldsInputs() {
//     return this.fields_.map(field => m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', { key: field.prop }, field.prop_name)),
//       m('input.form-control', {
//         type: 'text',
//         id: `${this.point_.uuid}_${field.prop}_input`,
//         value: this.point_[field.prop],
//         placeholder: field.placeholder,
//         oninput: field.oninput,
//         key: field.prop
//       })
//     ]))
//   }
//
//   createRemoteButtonSelect() {
//     return m('.input-group', [
//       m('.input-group-prepend', m('span.input-group-text', 'Кнопка удалённого открытия')),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_remote_button_select`,
//         class: this.point_.remote_button && this.inputs_.find(input => input.id === this.point_.remote_button) === undefined ? 'is-invalid' : '',
//         value: this.point_.remote_button,
//         onchange: event => {
//           const value = event.target.value
//           event.target.classList.remove('is-invalid')
//
//           this.point_.remote_button = value
//           this.setControllerFromDevice(value)
//           // Remove collisions with button and open sensors
//           supportedDevices.forEach(dev => {
//             if (this.point_[dev] && dev !== 'remote_button' && this.point_[dev] === this.point_.remote_button) {
//               this.point_[dev] = ''
//             }
//           })
//         }
//       }, [
//         m('option', { value: '', selected: this.point_.remote_button === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: input.id === this.point_.remote_button.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   createLockAndSensorInputs() {
//     return m('div', [
//       // Lock
//       m('.input-group.mb-1', [
//         m('.input-group-prepend', m('span.input-group-text', 'Реле замка')),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_lock_select`,
//           class: this.point_.lock && this.locks_.find(lock => lock.id === this.point_.lock) === undefined ? 'is-invalid' : '',
//           value: this.point_.lock,
//           onchange: event => {
//             const value = event.target.value
//             event.target.classList.remove('is-invalid')
//             this.point_.lock = value
//             this.setControllerFromDevice(value)
//           }
//         }, [
//           m('option', { value: '', selected: this.point_.lock === '' }, ''),
//           this.locks_.map(lock => {
//             if (this.controller_ && lock.controller !== this.controller_) { return null }
//             return m('option', {
//               key: lock.id,
//               value: lock.id,
//               selected: this.point_.lock === lock.id
//             }, lock.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ]),
//
//       // Open sensor
//       m('.input-group', [
//         m('.input-group-prepend', m('span.input-group-text', 'Датчик положения двери')),
//         m('select.custom-select', {
//           id: `${this.point_.uuid}_open_sensor_select`,
//           class: this.point_.open_sensor && this.inputs_.find(input => input.id === this.point_.open_sensor) === undefined ? 'is-invalid' : '',
//           value: this.point_.open_sensor,
//           onchange: event => {
//             const value = event.target.value
//             event.target.classList.remove('is-invalid')
//
//             this.point_.open_sensor = value
//             this.setControllerFromDevice(value)
//             // Remove collisions with button and remote button
//             if (this.point_.remote_button && value === this.point_.remote_button) {
//               this.point_.remote_button = ''
//             }
//             if (this.point_.button && value === this.point_.button) {
//               this.point_.button = ''
//             }
//           }
//         }, [
//           m('option', { value: '', selected: this.point_.open_sensor === '' }, ''),
//           this.inputs_.map(input => {
//             if (this.controller_ && input.controller !== this.controller_) { return null }
//             return m('option', {
//               key: input.id,
//               value: input.id,
//               selected: this.point_.open_sensor === input.id
//             }, input.description)
//           })
//         ]),
//         m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//       ])
//     ])
//   }
//
//   createOpenSensor(title = 'Датчик положения двери') {
//     return m('.input-group', [
//       m('.input-group-prepend', m('span.input-group-text', title)),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_open_sensor_select`,
//         class: this.point_.open_sensor && this.inputs_.find(input => input.id === this.point_.open_sensor) === undefined ? 'is-invalid' : '',
//         value: this.point_.open_sensor,
//         onchange: event => {
//           const value = event.target.value
//           event.target.classList.remove('is-invalid')
//           this.point_.open_sensor = value
//           this.setControllerFromDevice(value)
//           supportedDevices.forEach(dev => {
//             if (this.point_[dev] && dev !== 'open_sensor' && this.point_[dev] === this.point_.open_sensor) {
//               this.point_[dev] = ''
//             }
//           })
//         }
//       }, [
//         m('option', { value: '', selected: this.point_.open_sensor === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_.open_sensor === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   createControlButtons() {
//     if (this.onCreated_) {
//       return m('button.btn.btn-outline-success', { type: 'submit', onmousedown: event => event.stopPropagation(), title: 'Создать' }, m('i.fa.fa-plus'))
//     }
//     return [
//       m('button.btn.btn-outline-primary.mr-1', {
//         type: 'button',
//         onmousedown: event => event.stopPropagation(),
//         onclick: this.onClone.bind(this),
//         title: 'Создать новую точку прохода на основе этой'
//       }, m('i.far.fa-clone')),
//       m('button.btn.btn-outline-dark.mr-1', {
//         type: 'submit',
//         id: `ap_save_btn_${this.point_.uuid}`,
//         onmousedown: event => event.stopPropagation(),
//         title: 'Сохранить изменения'
//       }, m('i.far.fa-save')),
//       m('button.btn.btn-outline-danger', {
//         type: 'button',
//         title: 'Удалить',
//         'data-toggle': 'modal',
//         'data-target': `#delete_${this.point_.uuid}`,
//         onclick: () => {
//           m.mount(document.getElementById(`${this.point_.uuid}_confirm_delete_dialog`), {
//             view: () => m(ConfirmDialog, {
//               id: `delete_${this.point_.uuid}`,
//               question: `Вы действительно хотите удалить точку прохода "${this.point_.name}"?`,
//               on_confirm_cb: () => { this.onDeleteAccessPoint() }
//             })
//           })
//         },
//         onmousedown: event => event.stopPropagation()
//       }, m('i.fas.fa-trash-alt'))
//     ]
//   }
//
//   createCustomButton(prefix = 'noname', title = 'Безымянная кнопка', options = {}) {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', title)),
//       m('select.custom-select', {
//         id: `${this.point_.uuid}_${prefix}_remote_button_select`,
//         class: this.point_[`${prefix}_remote_button`] && !this.inputs_.find(input => input.id === this.point_[`${prefix}_remote_button`]) ? 'is-invalid' : '',
//         value: this.point_[`${prefix}_remote_button`],
//         onchange: event => {
//           const value = event.target.value
//           event.target.classList.remove('is-invalid')
//
//           this.point_[`${prefix}_remote_button`] = value
//           this.setControllerFromDevice(value)
//           // Remove collisions with button and open sensors
//           supportedDevices.forEach(dev => {
//             if (this.point_[dev] && dev !== `${prefix}_remote_button` && this.point_[dev] === this.point_[`${prefix}_remote_button`]) {
//               this.point_[dev] = ''
//             }
//           })
//         },
//         ...options
//       }, [
//         m('option', { value: '', selected: this.point_[`${prefix}_remote_button`] === '' }, ''),
//         this.inputs_.map(input => {
//           if (this.controller_ && input.controller !== this.controller_) { return null }
//           return m('option', {
//             key: input.id,
//             value: input.id,
//             selected: this.point_[`${prefix}_remote_button`] === input.id
//           }, input.description)
//         })
//       ]),
//       m('.invalid-feedback', 'Назначенное устройство не существует, занято или не соответствует остальным, выберите другое!')
//     ])
//   }
//
//   createCardHeader() {
//     return m('.bg-white.sticky-top', m('.card-header', [
//       m('.row', [
//         m('.col.d-flex.align-items-center',
//           this.onCreated_
//             ? m('h5', `Новая точка прохода "${this.point_.name}"`)
//             : m('h5', `${this.point_.name}`)),
//         m('.col-auto.text-right', this.createControlButtons()),
//       ])
//     ]))
//   }
//
//   createParamsControl(dsc, paramValue) {
//     const { type, name, values } = dsc
//
//     switch (type) {
//       case 'enum':
//         return m('select.custom-select', {
//           id: `${this.point_.uuid}_ext_param_${name}`,
//           value: paramValue,
//           onchange: m.withAttr('value', value => {
//             this.point_.setExtParam(name, value); m.redraw()
//           })
//         },
//         values.map(({ value, label }) => m('option', { value }, label)))
//       case 'boolean':
//         return m('select.custom-select', {
//           id: `${this.point_.uuid}_ext_param_${name}`,
//           value: paramValue,
//           onchange: m.withAttr('value', value => {
//             this.point_.setExtParam(name, value === 'true'); m.redraw()
//           })
//         }, [
//           m('option', { value: 'true', selected: paramValue }, 'Да'),
//           m('option', { value: 'false', selected: paramValue }, 'Нет')
//         ])
//       case 'integer':
//         return m('input.form-control', {
//           id: `${this.point_.uuid}_ext_param_${name}`,
//           value: paramValue,
//           type: 'text',
//           oninput: event => {
//             let value = event.target.value
//             switch (type) {
//               case 'integer':
//                 value = Number.parseInt(value, 10)
//                 if (Number.isNaN(value)) { value = '' }
//                 break
//               case 'boolean': value = !!value; break
//               default: break
//             }
//             this.point_.setExtParam(name, value)
//             event.target.classList.remove('is-invalid')
//           }
//         }, paramValue)
//       default:
//         return ''
//     }
//   }
//
//   createControllerSelect() {
//     return m('.input-group', [
//       m('.input-group-prepend', m('span.input-group-text', 'Контроллер')),
//       m('select.custom-select', {
//         value: this.controller_,
//         onchange: m.withAttr('value', value => { this.controller_ = value })
//       }, [
//         m('option', { value: '', selected: !this.controller_ }),
//         this.controllers_.map(ctl => m('option', { key: ctl, value: ctl, selected: this.controller_ === ctl }, ctl))
//       ])
//     ])
//   }
//
//   createExtParamsInputs() {
//     jquery(`#${this.point_.uuid}_ext_collapse`).on('show.bs.collapse', () => {
//       m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_ctl`), [
//         m('i.fa.fa-angle-double-up'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-up')
//       ])
//     })
//     jquery(`#${this.point_.uuid}_ext_collapse`).on('hide.bs.collapse', () => {
//       m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_ctl`), [
//         m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down')
//       ])
//     })
//
//     if (this.unusedExtParams_.length && !this.selectedExtParam_) {
//       this.selectedExtParam_ = this.unusedExtParams_[0].name
//     }
//
//     return m('.mt-2', [
//       m('button.btn.btn-link.btn-block.text-dark', {
//         type: 'button',
//         id: `#${this.point_.uuid}_ext_collapse_ctl`,
//         'data-toggle': 'collapse',
//         'data-target': `#${this.point_.uuid}_ext_collapse`,
//         'aria-controls': `${this.point_.uuid}_ext_collapse`,
//         'aria-expanded': 'false',
//         onclick: () => { jquery(`#${this.point_.uuid}_ext_collapse`).collapse('toggle') }
//       }, m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down')),
//       m(`.collapse#${this.point_.uuid}_ext_collapse`, [
//         // Used ext parameters
//         this.usedExtParams_.map(dsc => {
//           const paramValue = this.point_.getExtParam(dsc.name)
//           return m('.input-group.mt-1', { access_points_table: true, key: dsc.name }, [
//             m('.input-group-prepend', m('button.btn.btn-outline-danger', {
//               type: 'button',
//               onclick: () => {
//                 this.point_.removeExtParam(dsc.name)
//                 this.unusedExtParams_.push(dsc)
//                 this.usedExtParams_ = this.usedExtParams_.filter(item => item.name !== dsc.name)
//               }
//             }, m('i.fas.fa-trash-alt'))),
//             m('.input-group-prepend', m('span.input-group-text', dsc.description)),
//             dsc.type === 'boolean'
//               // Select
//               ? m('select.custom-select', {
//                 id: `${this.point_.uuid}_ext_param_${dsc.name}`,
//                 value: paramValue,
//                 onchange: m.withAttr('value', value => { this.point_.setExtParam(dsc.name, value === 'true'); m.redraw() })
//               }, [
//                 m('option', { value: 'true', selected: paramValue }, 'Да'),
//                 m('option', { value: 'false', selected: paramValue }, 'Нет')
//               ])
//               // Or input
//               : m('input.form-control', {
//                 id: `${this.point_.uuid}_ext_param_${dsc.name}`,
//                 value: paramValue,
//                 type: 'text',
//                 oninput: event => {
//                   let value = event.target.value
//                   switch (dsc.type) {
//                     case 'integer':
//                       value = Number.parseInt(value, 10)
//                       if (Number.isNaN(value)) { value = '' }
//                       break
//                     case 'boolean': value = !!value; break
//                     default: break
//                   }
//                   this.point_.setExtParam(dsc.name, value)
//                   event.target.classList.remove('is-invalid')
//                 }
//               }, paramValue)
//           ])
//         }),
//         // Unused ext parameters select
//         m('.input-group.mt-2', [
//           m('.input-group-prepend', m('button.btn.btn-outline-success', {
//             type: 'button',
//             onclick: () => {
//               if (this.selectedExtParam_) {
//                 const param = this.unusedExtParams_.find(item => item.name === this.selectedExtParam_)
//                 this.point_.setExtParam(this.selectedExtParam_, param.default_value)
//                 this.unusedExtParams_ = this.unusedExtParams_.filter(item => item.name !== this.selectedExtParam_)
//                 this.usedExtParams_.push(param)
//                 this.selectedExtParam_ = ''
//                 this.usedExtParams_.sort((dsc1, dsc2) => dsc1.sectionID - dsc2.sectionID)
//               }
//             }
//           }, m('i.fa.fa-plus'))),
//           m('select.custom-select', {
//             value: this.selectedExtParam_,
//             onchange: m.withAttr('value', value => { this.selectedExtParam_ = value })
//           }, [
//             m('option', { value: '', selected: !this.selectedExtParam_ }, ''),
//             this.unusedExtParams_.map(param => {
//               let value = param.default_value
//               if (typeof param.default_value === 'boolean') { value = value ? 'Да' : 'Нет' }
//               if (typeof param.default_value === 'string') { value = `"${value}"` }
//               return m('option', { value: param.name, selected: this.selectedExtParam_ === param.name }, `${param.description} (по умолчанию: ${value})`)
//             })
//           ])
//         ])
//       ])
//     ])
//   }
//
//   createExtParamsInputs_cust() {
//     jquery(`#${this.point_.uuid}_ext_collapse_cust`).on('show.bs.collapse', () => {
//       m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_cust_ctl`), [
//         m('i.fa.fa-angle-double-up'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-up')
//       ])
//     })
//     jquery(`#${this.point_.uuid}_ext_collapse_cust`).on('hide.bs.collapse', () => {
//       m.render(document.getElementById(`#${this.point_.uuid}_ext_collapse_cust_ctl`), [
//         m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down')
//       ])
//     })
//
//     let ind = -1, cur_val = []
//
//     if (this.unusedExtParams_.length) {
//       if (this.selectedExtParam_) {
//         ind = this.unusedExtParams_.findIndex(param => param.name === this.selectedExtParam_)
//       } else {
//         ind = 0
//         this.selectedExtParam_ = this.unusedExtParams_[0].name
//       }
//     }
//
//     if (ind > -1) {
//       let v = this.unusedExtParams_[ind].default_value
//       if (typeof this.unusedExtParams_[ind].default_value === 'boolean') { v = v ? 'Да' : 'Нет' }
//       if (typeof this.unusedExtParams_[ind].default_value === 'string') { v = `"${v}"` }
//       if (this.unusedExtParams_[ind].type === 'enum') { v = this.unusedExtParams_[ind].default_label }
//       cur_val = [{ value: this.unusedExtParams_[ind].name, title: `${this.unusedExtParams_[ind].description} (по умолчанию: ${v})` }]
//     } else {
//       cur_val = [{ value: '', title: '' }]
//     }
//
//     return [
//       m('.card-body.bg-white.pb-2.btn_add_params.sticky-top', { style: 'top: 63px; bottom: 0' }, [
//         m('button.btn.btn-outline-info.btn-block', {
//           type: 'button',
//           id: `#${this.point_.uuid}_ext_collapse_cust_ctl`,
//           'data-toggle': 'collapse',
//           'data-target': `#${this.point_.uuid}_ext_collapse_cust`,
//           'aria-controls': `${this.point_.uuid}_ext_collapse_cust`,
//           'aria-expanded': 'false',
//           onclick: () => { jquery(`#${this.point_.uuid}_ext_collapse_cust`).collapse('toggle') }
//         }, m('i.fa.fa-angle-double-down'), ' Дополнительные параметры ', m('i.fa.fa-angle-double-down'))
//       ]),
//       m('.card-body.bg-white.pt-1.add_params',
//         m(`.collapse#${this.point_.uuid}_ext_collapse_cust`, [
//           // Used ext parameters
//           this.usedExtParams_.map(dsc => {
//             const paramValue = this.point_.getExtParam(dsc.name)
//             return m('.input-group.mt-1', { access_points_table: true, key: dsc.name }, [
//               m('.input-group-prepend', m('button.btn.btn-outline-danger', {
//                 type: 'button',
//                 onclick: () => {
//                   this.point_.removeExtParam(dsc.name)
//                   this.unusedExtParams_.push(dsc)
//                   this.unusedExtParams_.sort((dsc1, dsc2) => dsc1.sectionID - dsc2.sectionID)
//                   this.usedExtParams_ = this.usedExtParams_.filter(item => item.name !== dsc.name)
//                 }
//               }, m('i.fas.fa-trash-alt'))),
//               m('.input-group-prepend', m('span.input-group-text', dsc.description)),
//               this.createParamsControl(dsc, paramValue)
//             ])
//           }),
//           // Unused ext parameters select
//           m('.input-group.mt-2.flex-full-width', [
//             m('.input-group-prepend', m('button.btn.btn-outline-success', {
//               type: 'button',
//               disabled: this.unusedExtParams_.length === 0,
//               onclick: () => {
//                 if (this.selectedExtParam_) {
//                   const param = this.unusedExtParams_.find(item => item.name === this.selectedExtParam_)
//                   this.point_.setExtParam(this.selectedExtParam_, param.default_value)
//                   this.unusedExtParams_ = this.unusedExtParams_.filter(item => item.name !== this.selectedExtParam_)
//                   this.usedExtParams_.push(param)
//                   this.selectedExtParam_ = ''
//                   this.usedExtParams_.sort((dsc1, dsc2) => dsc1.sectionID - dsc2.sectionID)
//                 }
//               }
//             }, m('i.fa.fa-plus'))),
//             m(DropdownInputSearch, {
//               val_cell: 'value',
//               title_cell: 'title',
//               segregate_cell: 'sectionID',
//               title_group: this.extParamsTitle_,
//               filter_dropdown: false,
//               optionsList: this.unusedExtParams_.map(param => {
//                 let value = param.default_value
//                 if (typeof param.default_value === 'boolean') { value = value ? 'Да' : 'Нет' }
//                 if (typeof param.default_value === 'string') { value = `"${value}"` }
//                 if (param.type === 'enum') { value = param.default_label }
//                 return { value: param.name, title: `${param.description} (по умолчанию: ${value})`, sectionID: param.sectionID }
//               }),
//               current_value: cur_val,
//               on_input_cb_2: value => {
//                 this.selectedExtParam_ = value[0].val
//               },
//             })
//           ])
//         ]))
//     ]
//
//     // return m('.add_params.mt-2', [,
//     // ])
//   }
//
//   createStateInput() {
//     return m('.input-group.mb-1', [
//       m('.input-group-prepend', m('span.input-group-text', m('strong', 'Режим работы'))),
//       m('select.custom-select', {
//         value: this.point_.state,
//         onchange: m.withAttr('value', value => { this.point_.state = value })
//       }, [
//         m('option', { value: 'NORMAL', selected: this.point_.state === 'NORMAL' }, 'Дежурный'),
//         m('option', { value: 'BLOCKED', selected: this.point_.state === 'BLOCKED' }, 'Заблокирована'),
//         m('option', { value: 'BLOCKED_SIDE_A', selected: this.point_.state === 'BLOCKED_SIDE_A' }, this.point_.type === 'single' ? 'Считыватель заблокирован' : 'Заблокирована со стороны A'),
//         m('option', { value: 'BLOCKED_SIDE_B', selected: this.point_.state === 'BLOCKED_SIDE_B' }, this.point_.type === 'single' ? 'Кнопка заблокирована' : 'Заблокирована со стороны B'),
//         m('option', { value: 'UNBLOCKED', selected: this.point_.state === 'UNBLOCKED' }, 'Разблокирована'),
//         m('option', { value: 'GUARDED', selected: this.point_.state === 'GUARDED' }, 'На охране'),
//       ])
//     ])
//   }
//
//   view() {
//     return m('form.card.shadow', {
//       onsubmit: event => {
//         event.preventDefault()
//         if (this.onCreated_) { this.onCreateAccessPoint() } else { this.onSaveAccessPoint() }
//       },
//       key: this.point_.uuid,
//       id: `${this.point_.uuid}_card`
//     }, [
//       this.createCardHeader(),
//       m('.card-body', [
//         m(`#${this.point_.uuid}_status_container`),
//         this.createStateInput(),
//         this.createInputs(),
//         // this.extParams_.empty ? null : this.createExtParamsInputs(),
//       ]), // card-body
//       this.extParams_.empty ? null : this.createExtParamsInputs_cust(),
//       m(`#${this.point_.uuid}_confirm_delete_dialog`),
//       this.cloneDialog_
//       // m(`#${this.point_.uuid}_clone_dialog_container`)
//     ]) // card
//   }
// }
//
// export default AbstractAccessPoint
