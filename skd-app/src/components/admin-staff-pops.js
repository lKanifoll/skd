'use strict'
import m from 'mithril'
import StaffPropertyModel from '../models/staff-property'
import DirectoryModel from '../models/directory'

export default class AdminStaffProps {
  constructor() {
    this.props_ = []
    this.newProps_ = []
    this.newProp_ = new StaffPropertyModel()
    this.dirs_ = []
  }

  set error(message) {
    m.render(document.getElementById('admin_staff_properties_status'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  oncreate() {
    StaffPropertyModel.loadAll()
      .then(props => {
        this.props_ = props
        return DirectoryModel.loadAll()
      })
      .then(dirs => {
        this.dirs_ = dirs
      })
      .catch(err => {
        this.error = `Не удалось загрузить данные: ${err.message}`
      })
  }

  createPropForm(prop, isNew, onclick) {
    return m('fieldset', { disabled: prop.default }, [
      m('.form-inline', [
        m('.form-group.mr-3', [
            isNew ?
              m('button.btn.btn-outline-success.btn-sm', m('i.fa.fa-plus'))
            : m('button.btn.btn-outline-danger.btn-sm', m('i.fa.fa-trash')),
        ]),
        m('.form-group.mr-1', m('input.form-control', {
          type: 'text',
          placeholder: 'Имя',
          value: prop.name,
          oninput: m.withAttr('value', value => { prop.name = value })
        })),
        m('.form-group.mr-1', m('input.form-control', {
          type: 'text',
          placeholder: 'Имя для отображения',
          value: prop.display_name,
          oninput: m.withAttr('value', value => { prop.display_name = value })
        })),
        m('.form-group.mr-1', m('select.form-control', {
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
        prop.type === 'directory_entry' ?
          m('.form-group.mr-1', m('select.form-control', {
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

          m('.custom-control.custom-checkbox', [
            m('input.custom-control-input#required_check', {
              type: 'checkbox',
              checked: prop.required,
              onchange: () => { alert(prop.required); prop.required = !porp.required; }
            }),
            m('label.custom-control-label', { for: 'required_check' }, 'Обязательное поле')
          ]),
        // m('.form-group.mr-4', [
        // ])
      ])
    ])
  }

  view() {
    return m('admin_staff_properties', [
      m('#admin_staff_properties_status'),
      m('ul.list-group.mb-4', [
        this.props_.concat(this.newProps_).map(prop => m('li.list-group-item', { key: prop.name }, [
          this.createPropForm(prop)
        ])),

        // Add new
        m('li.list-group-item', [
          this.createPropForm(this.newProp_, true)
        ])
      ]),

      m('button.btn.btn-outline-dark.mb-4', { onclick: () => { alert(JSON.stringify(this.newProp_)) } }, 'Сохранить'),

      // m('.card', [
      //   m('.card-body', [
      //   ])
      // ])

    ])
  }
}
