import m from 'mithril'
import jquery from 'jquery'
import cyrillicToTranslit from 'cyrillic-to-translit-js'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import Status from '../status'
import CustomDialog from '../common/custom-dialog'
import Localized from '../../models/localiztion'

export default class SkdStaffProps {
  constructor() {
    this.localized_ = new Localized()
    this.props_ = []
    this.newProps_ = []
    this.newProp_ = new StaffPropertyModel()
    this.dirs_ = []
    this.invalidAdd_ = false
    this.deleteProps_ = []

    this.progress_ = 0
    this.timerId_ = null

    this.status_ = new Status()
    this.waitingForServer_ = false

    this.deleteDialog_ = {
      header: this.localized_.staffpropsDialogDeleteConfirm,
      body: null
    }

    this.onLeave_ = event => {
      if (this.waitingForServer_) {
        event.preventDefault()
        event.returnValue = this.localized_.staffpropsLeavWarning
        return this.localized_.staffpropsLeavWarning
      }

      return undefined
    }
  }

  oncreate() {
    m.mount(document.getElementById('staff_properties_status'), this.status_)
    window.addEventListener('beforeunload', this.onLeave_)

    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props
        return DirectoryModel.loadAll()
      })
      .then(dirs => { this.dirs_ = dirs })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/staff_properties' }); return }
        this.status_.error = `${this.localized_.statusErrorUploadData}: ${err.message}`
      })
  }

  onremove() {
    if (this.timerId_) {
      clearTimeout(this.timerId_)
    }
    window.removeEventListener('beforeunload', this.onLeave_)
  }

  onAddProp() {
    if (!this.newProp_.name_valid || !this.newProp_.display_name_valid
        || this.props_.some(item => item.name === this.newProp_.name)
        || this.newProps_.some(item => item.name === this.newProp_.name)) {
      this.invalidAdd_ = true
      return
    }

    this.invalidAdd_ = false

    this.newProps_.push(this.newProp_)
    this.newProp_ = new StaffPropertyModel()
  }

  onDeleteProp(prop) {
    this.newProps_ = this.newProps_.filter(item => item.name !== prop.name)
    const found = this.props_.find(item => item.name === prop.name)
    if (found !== undefined) {
      this.deleteProps_.push(found)
      this.props_ = this.props_.filter(item => item.name !== prop.name)
    }
  }

  async showDeleteDialog(prop) {
    this.deleteDialog_.body = m(
      CustomDialog,
      {
        header: this.deleteDialog_.header.replace('#####', prop.display_name),
        confirmCb: async () => {
          await this.onDeleteProp(prop)
          this.deleteDialog_.body = null
        },
        cancelCb: () => { this.deleteDialog_.body = null; m.redraw() }
      }
    )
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

    if (count > 1 || !prop.name.match(/^(?!(?:uuid|cards|access_point|access_profile))[\s\S]+/g)) {
      document.getElementById(`${prop.id}_name`).classList.add('is-invalid')
      return false
    }

    return true
  }

  validateAll() {
    return this.props_.every(prop => this.validateProp(prop)) && this.newProps_.every(prop => this.validateProp(prop))
  }

  async onSaveChanges() {
    if (!this.validateAll()) { return }

    this.status_.clear()
    try {
      const promises = this.deleteProps_.map(prop => prop.delete())
      await Promise.all(promises)

      for (const prop of this.props_) {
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
      m.redraw()
    } catch (err) {
      if (err.status === 401) { throw err }
      throw new Error(`${this.localized_.statusErrorSaveChange}: ${err.message}`)
    }
  }

  createPropForm(prop, isNew) {
    return m('fieldset', { disabled: prop.default }, [
      m('.form-inline', [
        // Add/del button
        m('.form-group.mr-3.my-1', [
          isNew
            ? m('button.btn.btn-outline-success.btn-sm', {
              onclick: () => { this.onAddProp(); jquery('#save_btn').tooltip('dispose') }
            }, m('i.fa.fa-plus'))
            : m('button.btn.btn-outline-danger.btn-sm', {
              onclick: () => { this.showDeleteDialog(prop) }
            }, m('i.fas.fa-trash-alt')),
        ]),

        // Params
        m('.form-group.mr-2.my-1', m('input.form-control', {
          type: 'text',
          placeholder: this.localized_.staffpropsAliasLabel,
          class: (isNew && this.invalidAdd_ && !prop.display_name_valid) || (!isNew && !prop.display_name_valid) ? 'is-invalid' : '',
          value: prop.display_name,
          oninput: m.withAttr('value', value => {
            prop.display_name = value
            if (isNew) { prop.name = cyrillicToTranslit().transform(value, '_') }
          })
        })),
        prop.show_api_name || prop.default
          ? m('.form-group.mr-2.my-1', m('input.form-control', {
            type: 'text',
            placeholder: this.localized_.staffpropsAliasRestApiLabel,
            id: `${prop.id}_name`,
            class: (isNew && this.invalidAdd_ && !prop.name_valid) || (!isNew && !prop.name_valid) ? 'is-invalid' : '',
            value: prop.name,
            oninput: m.withAttr('value', value => {
              prop.name = value
            })
          }))
          : m('.from-group.mr-2.my-1', m('button.btn.btn-outline-secondary.btn-sm', { onclick: () => { prop.show_api_name = true } }, m('i.fa.fa-ellipsis-h'))),
        m('.form-group.mr-2.my-1', m('select.custom-select', {
          id: isNew ? 'type_prop_item' : '',
          value: prop.type,
          oninput: m.withAttr('value', value => {
            prop.type = value
            if (value === 'directory_entry' && this.dirs_.length) {
              prop.value_directory = this.dirs_[0].name
            }
          })
        }, [
          StaffPropertyModel.SUPPORTED_TYPES.map(type => m('option', {
            key: type,
            value: type,
            selected: type === prop.type
          }, StaffPropertyModel.typeName(type)))
        ])),

        // Value type directory
        prop.type === 'directory_entry'
          ? m('.form-group.mr-2.my-1', m('select.custom-select', {
            id: isNew ? 'directory_prop_item' : '',
            value: prop.value_directory,
            oninput: m.withAttr('value', value => { prop.value_directory = value })
          }, this.dirs_.map(dir => m('option', {
            key: dir.name,
            value: dir.name,
            selected: prop.value_directory === dir.name
          }, dir.name))))
          : m(''),

        m('.custom-control.custom-checkbox.mr-2.my-1', [
          m('input.custom-control-input#required_check', {
            type: 'checkbox',
            checked: prop.required,
          }),
          m('label.custom-control-label.my-1', {
            for: 'required_check',
            onclick: () => { if (!prop.default) { prop.required = !prop.required } }
          }, this.localized_.staffpropsCheckRequiredLabel)
        ]),
        m('.custom-control.custom-checkbox.my-1', [
          m('input.custom-control-input#show_in_search_check', {
            type: 'checkbox',
            checked: prop.show_in_search,
          }),
          m('label.custom-control-label.my-1', {
            for: 'show_in_search_check',
            onclick: () => { if (!prop.default) { prop.show_in_search = !prop.show_in_search } }
          }, this.localized_.staffpropsCheckSearchLabel)
        ])
      ]) // .form-inline
    ])
  }

  onApplyChanges() {
    this.status_.clear()
    this.onSaveChanges()
      .then(() => { this.status_.success = this.localized_.staffpropsStatusSaveSuccess })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/staff_properties' }); return }
        this.status_.error = `${this.localized_.staffpropsErrorApplyConfig}: ${err.message}`
      })
  }

  onProgress() {
    if (this.progress_ >= 100) {
      m.mount(document.getElementById('staff_props_progress'), null)
      this.progress_ = 0
      this.timerId_ = null
      this.waitingForServer_ = false
      m.redraw()
      return
    }

    this.progress_ += 1
    m.render(document.getElementById('staff_props_progress'), m('.progress.mb-4', [
      m('.progress-bar.bg-success.progress-bar-stripped', { role: 'progress', style: `width: ${this.progress_}%` })
    ]))
    this.timerId_ = setTimeout(() => {
      this.onProgress()
    }, 200)
    m.redraw()
  }

  view() {
    return m('admin_staff_properties', [
      m('#staff_props_progress'),
      m('#staff_properties_status'),
      m('div', m('ul.list-group.list-group-flush.mb-4', { style: 'display: inline-block' }, [
        this.props_.map(prop => m('li.list-group-item', { key: prop.id }, this.createPropForm(prop, false))),
        this.newProps_.map(prop => m('li.list-group-item', { key: prop.id }, this.createPropForm(prop, false))),
        m('li.list-group-item#new_prop_item', this.createPropForm(this.newProp_, true))
      ])),
      m('button.btn.btn-outline-success.mb-4#save_btn', {
        'data-placement': 'top',
        type: 'button',
        title: this.localized_.staffpropsTooltipAddField,
        onclick: () => {
          if (this.newProp_.name || this.newProp_.display_name) {
            document.getElementById('new_prop_item').classList.add('bg-warning')
            jquery('#save_btn').tooltip('show')
            return
          }

          document.getElementById('new_prop_item').classList.remove('bg-warning')
          this.onApplyChanges()
        }
      }, this.localized_.staffpropsButtonApply),

      this.waitingForServer_ ? m('#confirm_leave', { style: 'display: none' }) : m(''),

      this.deleteDialog_.body
    ])
  }
}
