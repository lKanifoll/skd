'use strict'
import m from 'mithril'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import CommandModel from '../../models/command'
import Status from '../status'
import jquery from 'jquery'
import cyrillicToTranslit from 'cyrillic-to-translit-js'

export default class SkdStaffProps {
  constructor() {
    this.props_ = []
    this.newProps_ = []
    this.newProp_ = new StaffPropertyModel()
    this.dirs_ = []
    this.invalidAdd_ = false
    this.deleteProps_ = []

    this.progress_ = 0
    this.timerId_ = null

    this.status_ = new Status()
  }

  oncreate() {
    m.mount(document.getElementById('admin_staff_properties_status'), this.status_)

    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs
        this.mountAllProps()
      })
      .catch(err => {
        if (err.status == 401) { return m.route.set('/login', { redirect: '/skd/staff_properties' }) }
        this.status_.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  onremove() {
    if (this.timerId_) {
      clearTimeout(this.timerId_)
    }
  }

  onAddProp() {
    if (!this.newProp_.name_valid || !this.newProp_.display_name_valid
        || this.props_.find(item => item.name === this.newProp_.name) !== undefined
        || this.newProps_.find(item => item.name === this.newProp_.name) !== undefined) {
      this.invalidAdd_ = true
      return
    }

    this.invalidAdd_ = false

    this.newProps_.push(this.newProp_)
    this.newProp_ = new StaffPropertyModel()

    this.mountAllProps()
  }

  onDeleteProp(prop) {
    this.newProps_ = this.newProps_.filter(item => item.name !== prop.name)
    const found = this.props_.find(item => item.name === prop.name)
    if (found !== undefined) {
      this.deleteProps_.push(found)
      this.props_ = this.props_.filter(item => item.name !== prop.name)
    }
  }

  validateProp(prop) {
    if (!prop.name_valid || !prop.display_name_valid) {
      return false
    }

    let count = 0
    this.props_.forEach(item => {
      if (prop.name === item.name) { ++count }
    })
    this.newProps_.forEach(item => {
      if (prop.name === item.name) { ++count }
    })

    if (count > 1 || !prop.name.match(/^(?!(?:uuid|cards|access_point))[\s\S]+/g)) {
      document.getElementById(`${prop.id}_name`).classList.add('is-invalid')
      return false
    }

    return true
  }

  validateAll() {
    for (let prop of this.props_) {
      if (!this.validateProp(prop)) {
        return false
      }
    }

    for (let prop of this.newProps_) {
      if (!this.validateProp(prop)) {
        return false
      }
    }

    return true
  }

  async onSaveChanges() {
    if (!this.validateAll() ) { return }

    this.status_.clear()
    try {
      let promises = this.deleteProps_.map(prop => prop.delete())
      await Promise.all(promises)

      for (let prop of this.props_) {
        if (prop.modified_) {
          await prop.save()
        }
      }

      if (this.newProps_.length) {
        await StaffPropertyModel.createNew(this.newProps_)
      }

      this.props_ = this.props_.filter(prop => this.deleteProps_.find(item => item.name === prop.name) === undefined)
      Array.prototype.push.apply(this.props_, this.newProps_)
      this.deleteProps_ = []
      this.newProps_ = []

      this.status_.success = `Данные успешно сохранены`
    } catch (err) {
      if (err.status == 401) { return m.route.set('/login', { redirect: '/skd/staff_properties' }) }
      this.status_.error = `Не удалось сохранить изменения: ${err.message}`
    }
    this.mountAllProps()
  }

  createPropForm(prop, isNew) {
    return m('fieldset', { disabled: prop.default }, [
      m('.form-inline', [
        // Add/del button
        m('.form-group.mr-3.my-1', [
            isNew ?
              m('button.btn.btn-outline-success.btn-sm', {
                onclick: () => { this.onAddProp(); jquery('#save_btn').tooltip('dispose') }
              }, m('i.fa.fa-plus'))
            : m('button.btn.btn-outline-danger.btn-sm', {
              onclick: () => { this.onDeleteProp(prop) }
            }, m('i.fas.fa-trash-alt')),
        ]),

        // Params
        m('.form-group.mr-2.my-1', m('input.form-control', {
          type: 'text',
          placeholder: 'Имя для отображения',
          class: (isNew && this.invalidAdd_ && !prop.display_name_valid) || (!isNew && !prop.display_name_valid) ? 'is-invalid' : '',
          value: prop.display_name,
          oninput: m.withAttr('value', value => {
            prop.display_name = value
            if (isNew) { prop.name = cyrillicToTranslit().transform(value, '_') }
          })
        })),
        prop.show_api_name || prop.default ?
          m('.form-group.mr-2.my-1', m('input.form-control', {
            type: 'text',
            placeholder: 'Имя для REST API',
            id: `${prop.id}_name`,
            class: (isNew && this.invalidAdd_ && !prop.name_valid) || (!isNew && !prop.name_valid) ? 'is-invalid' : '',
            value: prop.name,
            oninput: m.withAttr('value', value => {
              prop.name = value
            })
          })):
          m('.from-group.mr-2.my-1', m('button.btn.btn-outline-secondary.btn-sm', { onclick: () => prop.show_api_name = true }, m('i.fa.fa-ellipsis-h'))),
        m('.form-group.mr-2.my-1', m('select.custom-select', {
          value: prop.type,
          oninput: m.withAttr('value', value => {
            prop.type = value
            if (value === 'directory_entry' && this.dirs_.length) {
              prop.value_directory = this.dirs_[0].name
            }
          })
        }, [
          StaffPropertyModel.SUPPORTED_TYPES.map(type => {
            return m('option', {
              key: type,
              value: type,
              selected: type === prop.type
            }, StaffPropertyModel.typeName(type))
          })
        ])),

        // Value type directory
        prop.type === 'directory_entry' ?
          m('.form-group.mr-2.my-1', m('select.custom-select', {
            value: prop.value_directory,
            oninput: m.withAttr('value', value => { prop.value_directory = value })
          }, this.dirs_.map(dir => {
            return m('option', {
              key: dir.name,
              value: dir.name,
              selected: prop.value_directory === dir.name
            }, dir.name)
          })))
          : m(''),

          m('.custom-control.custom-checkbox.mr-2.my-1', [
            m('input.custom-control-input#required_check', {
              type: 'checkbox',
              checked: prop.required,
            }),
            m('label.custom-control-label.my-1', {
              for: 'required_check',
              onclick: () => { if (!prop.default) { prop.required = !prop.required }  }
            }, 'Обязательное поле')
          ]),
          m('.custom-control.custom-checkbox.my-1', [
            m('input.custom-control-input#show_in_search_check', {
              type: 'checkbox',
              checked: prop.show_in_search,
            }),
            m('label.custom-control-label.my-1', {
              for: 'show_in_search_check',
              onclick: () => { if (!prop.default) { prop.show_in_search = !prop.show_in_search }  }
            }, 'Показывать в результатах поиска')
          ])
      ]) // .form-inline
    ])
  }

  mountAllProps() {
    const e = document.getElementById('staff_props_list')
    m.mount(e, null)
    m.mount(e, {
      view: () => {
        return [
          this.props_.map(prop => m('li.list-group-item', { key: prop.id }, m(`#${prop.id}`))),
          this.newProps_.map(prop => m('li.list-group-item', { key: prop.id }, m(`#${prop.id}`))),
          m('li.list-group-item#new_prop_item', this.createPropForm(this.newProp_, true))
        ]
      },

      oncreate: () => {
        this.props_.forEach(prop => {
          m.mount(document.getElementById(prop.id), {
            view: () => { return this.createPropForm(prop, false) }
          })
        })
        this.newProps_.forEach(prop => {
          m.mount(document.getElementById(prop.id), {
            view: () => { return this.createPropForm(prop, false) }
          })
        })
      }
    })
  }

  onApplyChanges() {
    CommandModel.sendCommand(CommandModel.APPLY_STAFF_PROPERTIES)
      .then(() => {
        m.render(document.getElementById('staff_props_progress'), m('.progress.mb-4', [
          m('.progress-bar.bg-success', { role: 'progress', style: `width: ${this.progress_}%` })
        ]))

        this.timerId_ = setTimeout(() => {
          this.onProgress()
        }, 200)
      })
      .catch(err => {
        if (err.status == 401) { return m.route.set('/login', { redirect: '/skd/staff_properties' }) }
        this.status_.error = `Не удалось применить конфигурацию: ${err.message}`
      })
  }

  onProgress() {
    if (this.progress_ >= 100) {
      m.mount(document.getElementById('staff_props_progress'), null)
      this.progress_ = 0
      this.timerId_ = null
      return
    }

    this.progress_ += 1
    m.render(document.getElementById('staff_props_progress'), m('.progress.mb-4', [
          m('.progress-bar.bg-success.progress-bar-stripped', { role: 'progress', style: `width: ${this.progress_}%` })
    ]))
    this.timerId_ = setTimeout(() => {
      this.onProgress()
    }, 200)
  }

  view() {
    return m('admin_staff_properties', [
      m('#staff_props_progress'),
      m('#admin_staff_properties_status'),
      m('ul.list-group.list-group-flush.mb-4#staff_props_list', { style: 'display: inline-block' }),
      m('br'),
      m('button.btn.btn-outline-primary.mb-4.mr-2#save_btn', {
        'data-placement': 'top',
        type: 'button',
        title: 'Нажмите на плюс для создания нового поля',
        onclick: () => {
          if (this.newProp_.name || this.newProp_.display_name) {
            document.getElementById('new_prop_item').classList.add('border-danger')
            jquery('#save_btn').tooltip('show')
            return
          }
          this.onSaveChanges()
        }
      }, 'Сохранить'),
      m('button.btn.btn-outline-success.mb-4', {
        type: 'button',
        onclick: () => { this.onApplyChanges() }
      }, 'Применить конфигурацию'),
    ])
  }
}
