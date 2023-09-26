import m from 'mithril'
import Field from '../models/field'
import Form from './common/mass-editor/form'
import ProgressBarControl from './common/mass-editor/progress-bar-control'
import StatusForm from './common/mass-editor/status-form'
import AccessProfileModel from '../models/access-profile'
import UserAccessProfileModel from '../models/user-access-profile'
import DirectoryModel from '../models/directory'
import TextControl from './common/mass-editor/text-control'
import SelectControl from './common/mass-editor/select-control'
import DropDownControl from './common/mass-editor/dropdown-control'
import Log from './common/log/log'
import LogAccordion from './common/log/log-accordion/view'
import DateInput from './access-profile-date-input'

export default class StaffMassEditor extends StatusForm {
  constructor(Model, PropertyModel) {
    super()
    this.Model = Model
    this.PropertyModel = PropertyModel
    this.staffList = null
    this.staffCount_ = 0
    this.search = null
    this.dirs = null
    this.props = null
    this.propsWarning = null
    this.accessProfiles = null
    this.newProfile = new UserAccessProfileModel()
    this.addProfile = false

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

    this.warningList = []
    this.log_ = new Log({
      pauseFunc: () => this.onPause_(),
      isExceptionPaused: false
    })
    this.exceptionRows_ = []
  }

  updateFormDataByEmployee(formData, employee) {
    if (this.props) {
      this.props.forEach(prop => {
        switch (prop.type) {
          case 'directory_entry': {
            formData[prop.name] = (employee && employee.getProperty(prop.name)) ? employee.getProperty(prop.name) : ''
            break
          }
          case 'integer':
            formData[prop.name] = (employee && employee.getProperty(prop.name)) ? employee.getProperty(prop.name) : ''
            break
          default:
            formData[prop.name] = (employee && employee.getProperty(prop.name)) ? employee.getProperty(prop.name) : ''
        }
      })
    }

    formData.access_profile = (employee) ? employee.access_profile : ''
  }

  updateEmployeeByFormData(employee, formData) {
    const result_update = { result: true, errProp: [], msg: '' }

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
          const profileIndex = employee.access_profiles.findIndex(({ uuid }) => uuid === formData.access_profile)
          const addProfile = f.second.value
          const { res, msg } = this.checkProfiles(profileIndex, addProfile, employee.access_profiles.length)

          if (res) {
            employee.access_profiles = this.getNewProfiles(
              employee.access_profiles,
              formData.access_profile,
              addProfile,
              profileIndex
            )
          } else {
            result_update.result = res
            result_update.errProp.push({ msg, display_name: '' })
          }
        }
      })

    this.formOptions.fields
      .filter(f => !f.checked)
      .forEach(f => {
        const prop = this.props.find(p => p.name === f.name)
        if (prop) {
          if (employee.data_[f.name] === null || employee.data_[f.name] === undefined) {
            if (!prop.required) {
              employee.deleteProperty(f.name)
            } else {
              result_update.result = false
              result_update.errProp.push({ name: prop.name, display_name: prop.display_name, msg: 'не заполнено обязательное поле' })
            }
          }
        }
      })
    return result_update
  }

  getFieldTypeByPropertyType(propType) {
    switch (propType) {
      case 'string': return TextControl
      case 'integer': return TextControl
      case 'directory_entry': return DropDownControl
      default: return TextControl
    }
  }

  checkProfiles(profileIndex, addProfile, profilesLength) {
    const profileAdded = profileIndex !== -1

    if (addProfile) {
      if (profilesLength === 5) {
        return { res: false, msg: 'Не удалось добавить: Ограничение на количество профилей доступа: 5' }
      }

      return profileAdded
        ? { res: false, msg: 'Не удалось добавить: Профиль доступа уже добавлен' }
        : { res: true }
    }

    return profileAdded
      ? { res: true }
      : { res: false, msg: 'Не удалось заменить: Профиль доступа не добавлен' }
  }

  getNewProfiles(accessProfiles, profileUuid, addProfile, profileIndex) {
    const newProfile = { uuid: profileUuid, from: this.newProfile.from, to: this.newProfile.to }

    if (addProfile) {
      return [...accessProfiles, newProfile]
    }

    const copyProfiles = [...accessProfiles]
    copyProfiles[profileIndex] = newProfile

    return copyProfiles
  }

  getFieldByProperty(prop) {
    const field = new Field(prop.name, prop.display_name, this.getFieldTypeByPropertyType(prop.type))
    field.options = {}

    if (prop.type === 'integer') {
      field.options = {
        pattern: /^$|^\d+$/,
        errorText: 'Введите целое число',
        required: prop.required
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
    for (const uuid of this.staffList) {
      const empl = await this.Model.load(uuid)
      await this.saveStaff(empl)
    }
  }

  async saveBySearch() {
    let res = {}
    const options = {
      surname: this.search.surname,
      name: this.search.name,
      cursor: '',
      filter: this.search.filter
    }

    try {
      do {
        res = await this.Model.multiSearch(options)
        for (const empl of res.staff) {
          await this.saveStaff(empl)
        }
        options.cursor = res.cursor
      } while (res.cursor)
    } catch (err) {
      if (err.status === 401) { m.route.set('/login'); return }
      this.status.error = `Ошибка при загрузке данных пользователей: ${err.message}`
    }
  }

  async saveAll() {
    for (let page = 1; ; ++page) {
      try {
        const staff = await this.Model.loadPage(page)
        if (!staff.length) { return }
        for (const empl of staff) {
          await this.saveStaff(empl)
        }
      } catch (err) {
        if (err.status === 401) { m.route.set('/login'); return }
        this.log_.addError(`Ошибка при загрузке данных пользователей: ${err.message}`)
        return
      }
    }
  }

  async saveStaff(employee) {
    try {
      const employeeUpdate = this.updateEmployeeByFormData(employee, this.formOptions.formData)
      if (employeeUpdate.result) {
        this.transformToInteger(employee)
        await employee.save()
        this.log_.addSuccess(`Данные пользователя ${employee.full_name} сохранены`)
      } else {
        employeeUpdate.errProp.forEach(err => this.log_.addError(`${employee.full_name} ${err.msg ? `Ошибка редактирования ${err.msg}` : 'Ошибка редактирования поля'} ${err.display_name}`))
      }
    } catch (err) {
      this.log_.addError(`${employee.full_name} Ошибка редактирования`)
    }
  }

  async oncreate() {
    m.mount(document.getElementById('staff_mass_editor_status'), this.status)
    this.staffList = m.route.param('staff_list')
    this.search = m.route.param('search')

    try {
      this.dirs = await DirectoryModel.loadAll()
      this.props = await this.PropertyModel.loadAll()

      this.accessProfiles = (await AccessProfileModel.loadAll()) || []

      this.formOptions.fields = this.props
        .filter(prop => this.unnecessaryFields.indexOf(prop.name) === -1)
        .map(prop => this.getFieldByProperty(prop))

      this.formOptions.fields.push(new Field('access_profile', 'Профиль доступа', SelectControl, {
        objects: this.accessProfiles,
        titleField: 'name',
        keyField: 'uuid',
        emptyValue: ''
      },
      {
        control: DateInput,
        controlData: this.newProfile,
        options: ['Добавить', 'Заменить'],
        value: this.addProfile
      }))

      this.updateFormDataByEmployee(this.formOptions.formData, null)

      if (this.staffList) {
        this.formOptions.title += ` (Выбрано пользователей: ${this.staffList.length})`
        this.checkPropertyValue()
        this.stopFormLoading()
      } else if (this.search) {
        let searchRes = { count: 0 }
        const options = {
          surname: this.search.surname,
          name: this.search.name,
          cursor: '',
          filter: this.search.filter
        }

        searchRes = await this.Model.multiSearch(options)
        this.staffCount_ = searchRes.count || 0
        this.formOptions.title += ` (Найдено пользователей: ${this.staffCount_})`
        this.stopFormLoading()
      } else {
        this.staffCount_ = await this.Model.count()
        this.formOptions.title += ` (Выбрано пользователей: ${this.staffCount_})`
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

    this.log_.addSuccess('Редактирование завершено')
  }

  checkPropertyValue() {
    this.staffList.forEach(staff => {
      this.Model.load(staff)
        .then(employee => {
          const warningEmployee = this.checkTypeValue(employee.data_)
          if (!warningEmployee) {
            this.warningList.push(employee)
          }
        })
        .catch(err => {
          if (err.status === 404) {
            this.status_.warning = `Пользователь с идентификатором ${staff} не существует`
          } else { throw err }
        })
    })
  }

  checkTypeValue(empl_data) {
    let result = true
    this.props.forEach((prop) => {
      if (empl_data[prop.name] === undefined && prop.required) {
        const ind = this.formOptions.fields.findIndex(field => field.name === prop.name)
        if (ind > -1 && !this.formOptions.fields[ind].options.isWarning) {
          this.formOptions.fields[ind].options.isWarning = true
          this.formOptions.fields[ind].options.warningText = 'Обязательное поле не заполнено'
        }
      }
      if (empl_data[prop.name] === null && prop.type === 'integer') {
        const ind = this.formOptions.fields.findIndex(field => field.name === prop.name)
        if (ind > -1 && !this.formOptions.fields[ind].options.isWarning) {
          this.formOptions.fields[ind].options.isWarning = true
          this.formOptions.fields[ind].options.warningText = 'сохраненные данные не соответствуют типу поля'
        }
        result = false
      }
    })
    return result
  }

  transformToInteger(employee) {
    for (const item in employee.data_) {
      const prop = this.props.find(p => (p.name === item))
      if (prop && prop.type === 'integer') {
        employee.setProperty(item, employee.data_[item] ? +employee.data_[item] : undefined)
      }
    }
  }

  getProgressBar() {
    const progress = this.progressOptions.progress

    return (progress > 0)
      ? m('.row.mt-2', m('.col-12.col-lg-6', [
        m('.card.shadow', [
          m('.card-header', m('h5', this.progressOptions.title)),
          m('.card-body', [
            m(ProgressBarControl, {
              progressOptions: this.progressOptions
            })
          ])
        ])
      ]))
      : null
  }

  view() {
    return m('#staff_mass_editor.w-100', [
      m('#staff_mass_editor_status'),
      m('.row', [
        m('.col-12.col-lg-8.col-xl-6.mb-3.mb-lg-0', [
          m(Form, {
            formOptions: this.formOptions,
            onsubmit: () => this.onSubmit()
          })
        ]),
        this.warningList.length > 0
          ? m('.col-lg-4',
            m('.card.border-danger.shadow',
              m('.card-header.border-danger', m('h4.text-danger', 'Проблемные записи')),
              m('ul.list-group.list-group-flush',
                [
                  this.warningList.map(employee => m(`a[href='/#!/employee/${employee.uuid}'].list-group-item.list-group-item-action.text-danger.border-danger`, `${employee.full_name}`))
                ])))
          : null
      ]),
      m('.row', m('.col-lg-8.col-xl-10',
        m(LogAccordion, {
          logState: this.log_,
          name: 'Журнал редактирования'
        })))
    ])
  }
}
