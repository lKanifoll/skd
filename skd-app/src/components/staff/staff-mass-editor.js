'use strict'
import m from 'mithril'
import StaffModel from '../../models/staff'
import Field from '../../models/field'
import Form from '../common/mass-editor/form'
import ProgressBarControl from '../common/mass-editor/progress-bar-control'
import StatusForm from '../common/mass-editor/status-form'
import StaffPropertyModel from '../../models/staff-property'
import AccessProfileModel from '../../models/access-profile'
import DirectoryModel from '../../models/directory'
import ProgressInfo from '../../models/progress-info'
import TextControl from '../common/mass-editor/text-control'
import SelectControl from '../common/mass-editor/select-control'
import DropDownControl from '../common/mass-editor/dropdown-control'

export default class StaffMassEditor extends StatusForm {
  constructor() {
    super()
    this.staffList = null
    this.staffCount_ = 0
    this.search = null
    this.dirs = null
    this.props = null
    this.accessProfiles = null

    this.formOptions = {
      title: 'Редактирование',
      fields: [],
      formData: {},
      loading: true,
      error: null,
      isFieldsSelectable: true,
      submitButtonText: 'Сохранить'
    }

    this.progressOptions = {
      progress: 0,
      info: null,
      title: 'Сохранение'
    }

    this.unnecessaryFields = [
      'name',
      'surname',
      'second_name'
    ]
  }

  updateFormDataByEmployee(formData, employee) {
    if (this.props) {
      this.props.forEach(prop => {
        switch (prop.type) {
          case 'directory_entry': {
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : ''
            break
          }
          case 'integer':
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : ''
            break
          default:
            formData[prop.name] = (employee && employee.getProperty(prop.name))? employee.getProperty(prop.name) : ''
        }
      })
    }

    formData['access_profile'] = (employee)? employee.access_profile : ''
  }

  updateEmployeeByFormData(employee, formData) {
    this.formOptions.fields
      .filter(f => f.checked)
      .forEach(f => {
        const prop = this.props.find(p => p.name === f.name)

        if (prop) {
          switch (prop.type) {
            case 'directory_entry': {
              employee.setProperty(f.name, formData[f.name])
              break
            }
            case 'integer':
              employee.setProperty(f.name, formData[f.name] ? +formData[f.name] : undefined)
              break
            default:
              employee.setProperty(f.name, formData[f.name])
          }
        } else {
          employee.access_profile = formData['access_profile']
        }
      })
  }

  getFieldTypeByPropertyType(propType) {
    switch (propType) {
      case 'string': return TextControl
      case 'integer': return TextControl
      case 'directory_entry': return DropDownControl
      default: return TextControl
    }
  }

  getFieldByProperty(prop) {
    let field = new Field(prop.name, prop.display_name, this.getFieldTypeByPropertyType(prop.type))

    if (prop.type === 'integer') {
      field.options = {
        pattern: /^$|^\d+$/,
        errorText: 'Введите целое число'
      }
    }

    if (prop.type === 'directory_entry') {
      const dir = this.dirs.find(d => d.name === prop.value_directory)
      field.options = {
        values: dir.values,
        required: prop.required
      }
    }

    return field
  }

  async saveStaffList() {
    let i = 0
    for (const uuid of this.staffList) {
      try {
        const empl = await StaffModel.load(uuid)
        this.updateEmployeeByFormData(empl, this.formOptions.formData)
        await empl.save()
        this.progressOptions.info = new ProgressInfo(`Данные сотрудника [${empl.full_name}] сохранены`, false)
      } catch (err) {
        this.progressOptions.info = new ProgressInfo(`Ошибка при сохранении: ${err}`, true)
      }
      this.progressOptions.info.url = `/#!/employee/${uuid}`
      this.progressOptions.progress = Math.round(++i * 100 / this.staffList.length)
    }
  }

  async saveBySearch() {
    let count = 0
    let res = {}
    const options = {
      surname: this.search.surname,
      name: this.search.name,
      cursor: '',
      filter: this.search.filter
    }

    try {
      do {
        res = await StaffModel.search(options)
        count = await this.saveStaff(res.staff, count)
        options.cursor = res.cursor
      } while (res.cursor)
    } catch (err) {
      if (err.status === 401) { return m.route.set('/login') }
      this.status.error = `Ошибка при загрузке данных пользователей: ${err.message}`
      return
    }
  }

  async saveAll() {
    let count = 0
    for (let page = 1;; ++page) {
      try {
        const staff = await StaffModel.loadPage(page)
        if (!staff.length) { return }
        count = await this.saveStaff(staff, count)
      } catch (err) {
        if (err.status === 401) { return m.route.set('/login') }
        this.status.error = `Ошибка при загрузке данных пользователей: ${err.message}`
        return
      }
    }
  }

  async saveStaff(staff, counter) {
    for (const empl of staff) {
      try {
        this.updateEmployeeByFormData(empl, this.formOptions.formData)
        await empl.save()
        this.progressOptions.info = new ProgressInfo(`Данные сотрудника [${empl.full_name}] сохранены`, false)
      } catch (err) {
        this.progressOptions.info = new ProgressInfo(`Ошибка сохранения: ${err}`, true)
      }
      this.progressOptions.info.url = `/#!/employee/${empl.uuid}`
      this.progressOptions.progress = Math.round(++counter * 100 / this.staffCount_)
    }

    return counter
  }

  async oncreate() {
    m.mount(document.getElementById('staff_mass_editor_status'), this.status)
    this.staffList = m.route.param('staff_list')
    this.search = m.route.param('search')

    try {
      this.dirs = await DirectoryModel.loadAll()
      this.props = await StaffPropertyModel.loadAll()

      this.accessProfiles = (await AccessProfileModel.loadAll()) || []

      this.formOptions.fields = this.props
        .filter(prop => this.unnecessaryFields.indexOf(prop.name) === -1)
        .map(prop => this.getFieldByProperty(prop))

      this.formOptions.fields.push(new Field('access_profile', 'Профиль доступа', SelectControl, {
        objects: this.accessProfiles,
        titleField: 'name',
        keyField: 'uuid',
        emptyValue: ''
      }))

      this.updateFormDataByEmployee(this.formOptions.formData, null)

      if (this.staffList) {
        this.formOptions.title += ` (Выбрано сотрудников: ${this.staffList.length})`
        this.stopFormLoading()
      } else if (this.search) {
        let searchRes = { count: 0 }
        const options = {
          surname: this.search.surname,
          name: this.search.name,
          cursor: '',
          filter: this.search.filter
        };

        searchRes = await StaffModel.search(options)
        this.staffCount_ = searchRes.count || 0
        this.formOptions.title += ` (Найдено сотрудников: ${this.staffCount_})`
        this.stopFormLoading()
      } else {
        this.staffCount_ = await StaffModel.count()
        this.formOptions.title += ` (Выбрано сотрудников: ${this.staffCount_})`
        this.stopFormLoading()
      }
      m.redraw()
    } catch (err) {
      this.status.error = `Ошибка при загрузке данных: ${err.message}`
    }
  }

  async onSubmit() {
    this.status.clear()

    this.progressOptions = {
      progress: 0,
      info: null,
      title: 'Сохранение'
    }

    if (this.staffList) {
      await this.saveStaffList()
    } else if (this.search) {
      await this.saveBySearch()
    } else {
      await this.saveAll()
    }
  }

  getProgressBar() {
    let progress = this.progressOptions.progress

    return (progress > 0) ?
      m('.row.mt-2',
        m('.col-12.col-lg-6', [
          m('.card.shadow', [
            m('.card-header', m('h5', this.progressOptions.title)),
            m('.card-body', [
              m(ProgressBarControl, {
                progressOptions: this.progressOptions
              })
            ])
          ])
        ])
      ): null
  }

  view() {
    return m('#staff_mass_editor', [
      m('#staff_mass_editor_status'),
      m('.row', [
        m('.col-12.col-lg-6', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => this.onSubmit()
          })
        ])
      ]),
      this.getProgressBar()
    ])
  }
}
