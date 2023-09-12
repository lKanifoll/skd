import m from 'mithril'
import jquery from 'jquery'
import { DateTime } from 'luxon'
import listener from '../../services/sse-listener'
import notification from '../../services/notification'
import StaffModel from '../../models/staff'
import AccessProfileModel from '../../models/access-profile'
import AccessPoints from '../../models/access-point-v2/access-point'
import BiometryModel from '../../models/biometry'
import ConfirmDialog from '../common/confirm-dialog'
import SelectByName from '../select-by-name'
import StaffPropertyModel from '../../models/staff-property'
import DirectoryModel from '../../models/directory'
import ImageModel from '../../models/image'
import ComponentPhotoPicker from '../photo-picker'
import Status from '../status'
import AuthUserModel from '../../models/auth-user'
import AuthService from '../../services/auth'
import StaffCardsSelect from './staff-cards-select'
import IdentifierModel from '../../models/identifier'
import DropdownInput from '../dropdown-input'
import Validations from '../../utils/validations'
import TextInput from '../common/controls/text-input'
import SelectInput from '../common/controls/select-input'
import CustomDialog from '../common/custom-dialog'
import CheckListInput from '../common/controls/checklist-input'
import PieTimer from '../common/pie-timer'
import ProgressBar from '../progress-bar'
import ExpandArrow from '../common/graphic-elements/expand-arrow'
import DateTimeInput from '../date-time/date-time-input'

export default class Employee {
  constructor() {
    this.employee_ = new StaffModel()
    this.myCards_ = []
    this.myAccessProfiles_ = []
    this.notAddedProfiles_ = []
    this.selectedProfile_ = new AccessProfileModel()
    this.selectedCard_ = null
    this.deleteDialog_ = m('div')
    this.profileAddingDialog = null
    this.pointsMap = new Map()
    this.profiles_ = []
    this.props_ = []
    this.photo_ = null
    this.status_ = new Status()
    this.authUsers_ = []
    this.authUser_ = null
    this.clearAuthUser_ = null
    this.editForm_ = false
    this.confirmDialog_ = new ConfirmDialog()
    this.emptyOption_ = { name: '', value: '' }
    this.isProfileClosed_ = true
    this.createVirtualCardOption_ = { name: 'Создать виртуальную карту', value: 'virtual_card' }

    this.newCardsCode = []

    this.biometry_ = {
      models: [],
      options: [this.emptyOption_],
      description: 'отсутствуют',
      sseData: '',
      dialog: {
        displayType: 'none',
        showSpinner: false,
        showTimer: false,
        readerUuid: '',
        cardCode: '',
        readerModels: [],
        mErrors: new Map(),
        status: '',
        description: '',
        progress: 0,
      },
      readersInUse: [],
      subdevicesUpdate: {
        status: 'STOPPED',
        devices: []
      }
    }

    this.saving_ = false
    this.operationSuccess_ = false

    this.handleNewBiometry_ = data => { this.onNewBiometry(data) }
    this.handleBiometryUpdate_ = data => { this.onBiometryUpdate(data) }
  }

  oninit() {
    listener.subscribe('staff_biometry', this.handleNewBiometry_)
    listener.subscribe('biometry_update', this.handleBiometryUpdate_)

    this.setBiometryReadersInUse()
      .then(() => this.setSubdevicesUpdate())
      .then(() => {
        const biometry = this.biometry_
        const dialog = biometry.dialog

        if (biometry.subdevicesUpdate.status === 'STARTED' && this.hasBiometry()) {
          dialog.displayType = 'subdevicesUpdate'
          this.setBiometrySubdevicesUpdateStatus()
          m.redraw()
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  oncreate() {
    m.mount(document.getElementById('staff_edit_status_container'), this.status_)
    jquery('[data-toggle="tooltip"]').tooltip()

    // Load employee
    const uuid = m.route.param('uuid')
    let promise = Promise.resolve()

    if (uuid) {
      this.employee_.uuid = uuid
      promise = StaffModel.load(uuid)
        .then(employee => {
          this.employee_ = employee
          this.editForm_ = true
          return this.loadCards()
        })
        .then(() => this.loadProfiles())
        .catch(err => {
          if (err.status === 404) {
            this.status_.warning = `Сотрудник с идентификатором ${uuid} не существует`
          } else { throw err }
        })
    }

    promise.then(() => this.setBiometryReadersInUse())
      .then(() => DirectoryModel.loadAll())
      .then(dirs => {
        this.dirs_ = dirs
        return StaffPropertyModel.loadAll()
      })
      .then(props => {
        this.props_ = props
        this.setupProperties()

        ImageModel.load(this.employee_.uuid)
          .then(image => {
            this.photo_ = image
            this.createImage(image)
          })
          .catch(err => {
            if (err.status === 401) { m.route.set('/login'); return }
            if (err.status !== 404) { this.status_.error = `Ошибка при загрузке фото: ${err.message}` }
            this.createImage()
          })

        return BiometryModel.loadAll()
      })
      // Load biometry options
      .then(biometryModels => {
        this.biometry_.models = biometryModels
        this.biometry_.options.push(...biometryModels.map(model => ({ name: model.name, value: model.uuid })))
        return AuthService.role === 'admin' ? AuthUserModel.loadAll() : []
      })
      // Load authorization users
      .then(users => {
        this.authUsers_ = users.filter(user => (user.user === '' || user.user === this.employee_.uuid))
        this.authUsers_.find(user => {
          if (user.user === this.employee_.uuid) {
            this.authUser_ = user
            this.clearAuthUser_ = user
            return true
          }
          return false
        })
      })
      .then(() => {
        if (this.editForm_) { this.validate() }
        return AccessProfileModel.loadAll()
      })
      .then(profiles => {
        // const profilesUuids = this.myAccessProfiles_.map((myProfile) => myProfile.uuid)
        this.notAddedProfiles_ = profiles.filter(profile => !this.employee_.access_profiles.includes(profile.uuid))
        if (!this.employee_.access_profiles.length) {
          this.isProfileClosed_ = false
        }
        if (this.notAddedProfiles_[0]) {
          this.selectedProfile_ = this.notAddedProfiles_[0]
        }
        return AccessPoints.loadAll()
      })
      .then(points => {
        points.forEach(point => { this.pointsMap.set(point.uuid, point.name) })
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    m.mount(document.getElementById('photo_picker_container'), null)
    listener.unsubscribe('staff_biometry', this.handleNewBiometry_)
    listener.unsubscribe('biometry_update', this.handleBiometryUpdate_)
  }

  closeBiometryDialog() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    dialog.displayType = 'none'
    dialog.cardCode = ''
    dialog.readerUuid = ''
    dialog.status = ''
    dialog.description = ''
    dialog.mErrors.clear()
    dialog.progress = 0
    dialog.showSpinner = false
    dialog.showTimer = false
    dialog.readerModels = []
  }

  updateEmployee() {
    return StaffModel.load(this.employee_.uuid)
      .then(async employee => {
        this.employee_ = employee
        this.myCards_ = []
        for (const code of this.employee_.cards) {
          this.myCards_.push(await IdentifierModel.load(code))
        }
      })
  }

  setupProperties() {
    this.props_.forEach(prop => {
      if (prop.type === 'directory_entry') {
        const dir = this.dirs_.find(item => item.name === prop.value_directory)
        if (dir && dir.values.length) {
          if (prop.required) {
            if (!this.employee_.getProperty(prop.name)) {
              this.employee_.setProperty(prop.name, '')
            }
          } else if (!dir.values.find(value => value === '')) {
            dir.values.unshift('')
          }
        }
      }
    })
  }

  async loadCards() {
    try {
      this.myCards_ = []
      for (const code of this.employee_.cards) {
        this.myCards_.push(await IdentifierModel.load(code))
      }
      m.redraw()
    } catch (err) {
      this.status_.error = `Не удалось загрузить данные карт пользователя: ${err.message}`
      if (err.status === 401) { m.route.set('/login', { redirect: `/employee/${this.employee_.uuid}` }) }
    }
  }

  async loadProfiles() {
    try {
      this.myAccessProfiles_ = []
      for (const uuid of this.employee_.access_profiles) {
        const profile = await AccessProfileModel.load(uuid)
        await profile.loadUserAccessProfile(this.employee_.uuid)
        this.myAccessProfiles_.push(profile)
      }
      m.redraw()
    } catch (err) {
      this.status_.error = `Не удалось загрузить данные профилей пользователя: ${err.message}`
      if (err.status === 401) { m.route.set('/login', { redirect: `/employee/${this.employee_.uuid}` }) }
    }
  }

  createImage(image) {
    if (!image) { document.getElementById('photo_caption').innerText = 'Сделать фото сотрудника' }

    // Configure photo picker
    const picker = document.getElementById('photo_picker_container')
    m.mount(picker, null)
    m.mount(picker, {
      view: () => m(ComponentPhotoPicker, {
        photo: image,
        image_uuid: this.employee_.uuid,
        on_photo_cb: photo => {
          this.photo_ = photo
          document.getElementById('photo_caption').innerText = 'Фото сотрудника'
        },
        on_clear_cb: () => {
          this.photo_ = null
          image.delete()
          document.getElementById('photo_caption').innerText = 'Сделать фото сотрудника'
        }
      }),
    })
  }

  validate() {
    let valid = true
    for (const prop of this.props_) {
      let ok = true
      const value = this.employee_.getProperty(prop.name)
      if (prop.required && !value) {
        ok = false
      }

      if (prop.type === 'directory_entry' && prop.required && value) {
        const dir = this.dirs_.find(dirItem => dirItem.name === prop.value_directory)
        if (dir && dir.values.find(item => item === value) === undefined) {
          ok = false
        }
      }
      if (prop.type === 'directory_entry' && value) {
        const d = this.dirs_.find(dirItem => dirItem.name === prop.value_directory)
        if (d && d.value_type === 'integer' && d.values.find(item => item === value) === undefined) {
          const intValue = Number.parseInt(value, 10)
          if (Number.isNaN(intValue) || intValue === null) {
            ok = false
          } else {
            this.employee_.setProperty(prop.name, intValue)
          }
        }
      }
      if (prop.type === 'integer' && value) {
        const int = Number.parseInt(value, 10)
        if (Number.isNaN(int) || int === null) {
          ok = false
        } else {
          this.employee_.setProperty(prop.name, int)
        }
      }

      if (this.employee_.pin && this.employee_.pin.length < 4) {
        valid = false
        document.getElementById('pin_code_input').classList.add('is-invalid')
      }

      if (!ok) {
        const element = document.getElementById(`input_${prop.id}`)
        if (element) {
          element.classList.add('is-invalid')
          valid = false
        }
      }
    }

    return valid
  }

  onSubmit() {
    this.employee_.access_profiles = this.myAccessProfiles_.map(({ uuid, from, to }) => ({ uuid, from, to }))
    if (this.editForm_) { this.onSaveEmployee() } else { this.onCreateEmployee() }
  }

  onCreateEmployee() {
    this.status_.clear()
    if (!this.validate()) { return }

    this.saving_ = true

    this.employee_.create()
      .then(() => {
        if (this.photo_ !== null) {
          return this.photo_.create()
        }
        return undefined
      })
      // Save auth user attachment if any
      .then(() => {
        if (this.authUser_) {
          this.authUser_.user = this.employee_.uuid
          return this.authUser_.save()
        }
        return undefined
      })
      .then(() => {
        this.editForm_ = true
        this.saving_ = false
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: '/staff' }) }
        this.status_.error = `Ошибка при создании пользователя: ${err.message}`
        this.saving_ = false
        return undefined
      })
  }

  onSaveEmployee() {
    this.status_.clear()
    if (!this.validate()) { return }

    this.saving_ = true
    this.operationSuccess_ = false

    this.employee_.save()
      .then(() => {
        if (this.photo_ !== null) {
          return this.photo_.save()
            .catch(() => this.photo_.create())
        }
        return undefined
      })
      // Save auth user attachment if any
      .then(() => {
        if (this.authUser_) {
          this.authUser_.user = this.employee_.uuid
          return this.authUser_.save()
        }
        return undefined
      })
      .then(() => {
        if ((this.clearAuthUser_ && !this.authUser_)
            || (this.clearAuthUser_ && this.authUser_.login !== this.clearAuthUser_.login)) {
          this.clearAuthUser_.user = ''
          return this.clearAuthUser_.save()
        }
        return undefined
      })
      .then(() => {
        this.clearAuthUser_ = this.authUser_
        this.saving_ = false
        this.operationSuccess_ = true
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login', { redirect: `/employee/${this.employee_.uuid}` }) }
        this.status_.error = `Ошибка при сохранении данных: ${err.message}`
        this.saving_ = false
        return undefined
      })
  }

  onDetachCard(card) {
    this.status_.clear()
    this.employee_.removeCard(card)

    if (!this.editForm_) {
      this.myCards_ = this.myCards_.filter(item => item.code !== card.code)
      return
    }

    this.employee_.save()
      .then(() => {
        card.user_uuid = ''
        this.myCards_ = this.myCards_.filter(item => item.code !== card.code)
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при отвязывании карты ${card.code}: ${err.message}`
      })
  }

  onNewBiometry(data) {
    // SSE
    const biometry = this.biometry_

    biometry.sseData = JSON.parse(data)
    this.setBiometryReadersInUse()
      .then(() => {
        this.setNewBiometryDialogStatus()
      })
  }

  onBiometryUpdate(data) {
    // SSE
    const biometry = this.biometry_
    const dialog = biometry.dialog
    const parsedData = JSON.parse(data)

    biometry.subdevicesUpdate.status = parsedData.status
    biometry.subdevicesUpdate.devices = parsedData.devices

    this.setSubdevicesUpdateProgress(parsedData)
    if (dialog.progress === 0) { dialog.mErrors.clear() }

    if (biometry.subdevicesUpdate.status === 'STARTED' && this.hasBiometry()) {
      dialog.displayType = 'subdevicesUpdate'
      this.setBiometrySubdevicesUpdateStatus()
      m.redraw()
    }
  }

  setBiometryReadersInUse() {
    const biometry = this.biometry_
    return new Promise((res, rej) => {
      StaffModel.getBiometryReadersInUse()
        .then((readers) => {
          biometry.readersInUse = readers
          res()
        })
        .catch(err => { rej(err) })
    })
  }

  setBiometryReaderInUseStatus(readerName, dialogStatus) {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    dialog.showTimer = false
    dialog.showSpinner = true
    dialog.status = dialogStatus || 'inProcess'
    dialog.description = `Считыватель ${readerName ? `${readerName} ` : ''}используется. Пожалуйста, подождите.`
  }

  setSubdevicesUpdate() {
    return new Promise((res, rej) => {
      BiometryModel.getBiometryUpdateStatus()
        .then(subdevicesUpdate => {
          const biometry = this.biometry_
          biometry.subdevicesUpdate.status = subdevicesUpdate.status
          biometry.subdevicesUpdate.devices = subdevicesUpdate.devices

          if (subdevicesUpdate.status === 'STARTED') {
            this.setSubdevicesUpdateProgress(subdevicesUpdate)
          }
          res()
        })
        .catch(err => { rej(err) })
    })
  }

  setBiometrySubdevicesUpdateStatus() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    dialog.showTimer = false
    dialog.showSpinner = true
    dialog.status = 'inProcess'
    dialog.description = 'Идет обновление баз данных сотрудников набиометрических считывателях. Пожалуйста, подождите.'
  }

  setSubdevicesUpdateProgress(data) {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    if (data.devices.length) {
      let sumWithoutErr = 0
      let numWithoutErr = 0

      data.devices.forEach(reader => {
        if (reader.error_status) {
          if (!dialog.mErrors.has(reader.device_uuid)) {
            dialog.mErrors.set(reader.device_uuid, reader.error_status)
          }
          return
        }

        sumWithoutErr += reader.progress
        numWithoutErr += 1
      })

      dialog.progress = numWithoutErr > 0 ? sumWithoutErr / numWithoutErr : 0
    }

    if (dialog.progress >= 100 && data.status === 'STOPPED') {
      if (dialog.displayType === 'subdevicesUpdate') {
        dialog.status = 'finished'
      } else if (dialog.mErrors.size) {
        notification.addError({
          header: 'Биометрические базы данных обновлены с ошибкой!',
          body: m('', [
            'Базы данных сотрудников на биометрических считывателях были обновлены с ошибками:',
            this.createBiometryUpdateErrorsList()
          ])
        })
      } else {
        notification.addSuccess({
          header: 'Биометрические базы данных обновлены!',
          body: 'Успешно обновлены базы данных сотрудников на биометрических считывателях.'
        })
      }
    }

    m.redraw()
  }

  clearDialogStatus() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    dialog.showSpinner = false
    dialog.showTimer = false
    dialog.status = ''
    dialog.description = ''
  }

  hasBiometry() {
    return !!this.employee_.biometry_models.length
  }

  isReaderInUse(readerUuid) {
    const biometry = this.biometry_
    return biometry.readersInUse.some(reader => reader.biometry_uuid === readerUuid)
  }

  isReaderInUseForCurrentEmployee() {
    const biometry = this.biometry_
    return biometry.readersInUse.some(reader => reader.user_uuid === this.employee_.uuid)
  }

  checkReadersStatus() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    if (dialog.displayType === 'subdevicesUpdate' && biometry.readersInUse.length) {
      const readerName = biometry.models.find(model => model.uuid === biometry.readersInUse[0].biometry_uuid).name
      this.setBiometryReaderInUseStatus(readerName, 'opened')
      return
    }

    if (biometry.subdevicesUpdate.status === 'STARTED') {
      this.setBiometrySubdevicesUpdateStatus()
      return
    }

    if (biometry.readersInUse.length && !dialog.showSpinner && !dialog.showTimer) {
      const readerInUseForCurrentEmployee = biometry.readersInUse.find(reader => (
        reader.user_uuid === this.employee_.uuid
        && biometry.options.some(opt => opt.value === reader.biometry_uuid)
      ))

      if (this.isReaderInUse(dialog.readerUuid)) {
        this.setBiometryReaderInUseStatus()
      } else if (readerInUseForCurrentEmployee) {
        dialog.readerUuid = readerInUseForCurrentEmployee.biometry_uuid
        dialog.cardCode = readerInUseForCurrentEmployee.card_code
        this.setBiometryReaderInUseStatus()
      }
    }
  }

  setNewBiometryDialogStatus() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    if (dialog.displayType !== 'add') { return }

    const readerName = biometry.options.find(opt => opt.value === biometry.sseData.biometry_uuid)?.name
    const isSseForCurrentEmployee = biometry.sseData.user_uuid === this.employee_.uuid

    if (!isSseForCurrentEmployee) {
      this.clearDialogStatus()
      this.checkReadersStatus()
      m.redraw()
      return
    }

    switch (biometry.sseData.status) {
      case 'ZKTECO APPLY':
        if (dialog.displayType === 'add') {
          dialog.showSpinner = false
          dialog.showTimer = false
          dialog.status = 'finished'
          dialog.description = 'Данные приняты! Фото и карта сотрудника будут переданы во все устройства ZKTeco'
        }
        break
      case 'HIKVISION APPLY':
        if (dialog.displayType === 'add') {
          dialog.showSpinner = false
          dialog.showTimer = false
          dialog.status = 'finished'
          dialog.description = 'Данные приняты! Фото и карта сотрудника успешно загружены в приборы HIKVISION'
          setTimeout(() => this.loadCards().catch(e => e), 1000)
        }
        break
      case 'READER READY':
        if (dialog.displayType === 'add') {
          dialog.showSpinner = false
          dialog.showTimer = true
          dialog.status = 'ready'
          dialog.description = 'Устройство готово к считыванию биометрии'
        } else {
          notification.addInfo({
            header: 'Считывание биометрии',
            body: `Считыватель ${readerName} готов к считыванию биометрии!`
          })
        }
        break
      case 'GOT BIOMETRY DATA':
        this.updateEmployee()
          .then(() => {
            dialog.showSpinner = false
            dialog.showTimer = false

            if (dialog.displayType === 'add') {
              dialog.status = 'finished'
              dialog.description = 'Биометрия успешно считана!'
            } else {
              notification.addSuccess({
                header: 'Биометрия успешно считана!',
                body: `Считывателем ${readerName} успешно считана биометрия сотрудника ${this.employee_.full_name}`
              })
            }
          })
          .catch(err => {
            throw err
          })
        break
      case 'ERROR':
        dialog.showSpinner = false
        dialog.showTimer = false

        if (dialog.displayType === 'add') {
          dialog.status = 'error'
          dialog.description = dialog.sseData?.error
            ? dialog.sseData.error
            : 'Биометрия не считана'
        } else {
          notification.addError({
            header: 'Биометрия не считана',
            body: `${dialog.sseData?.error ? `${dialog.sseData.error}\n` : ''}Считыватель ${readerName}`
          })
        }
        break
      default:
        dialog.showSpinner = false
        dialog.showTimer = false

        if (dialog.displayType === 'add') {
          dialog.status = 'error'
          dialog.description = 'Ой, что-то пошло не так =('
        } else {
          notification.addError({
            header: 'Ошибка считывания биометрии!',
            body: `Ой, что-то пошло не так =(\nСчитыватель ${readerName}`
          })
        }
        break
    }
    m.redraw()
  }

  createPropInput(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) { dir = { values: [] } }
      return m('.input-group.mb-2', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(DropdownInput, {
          type: dir.value_type === 'integer' ? 'number' : 'text',
          input_id: prop.id,
          values: dir.values,
          required: prop.required,
          placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязательно для заполнения',
          current_value: dir.value_type === 'integer' ? Number(this.employee_.getProperty(prop.name)) : this.employee_.getProperty(prop.name),
          on_input_cb: value => {
            if (dir.value_type === 'integer' && value === '') {
              this.employee_.setProperty(prop.name, undefined)
            } else {
              this.employee_.setProperty(prop.name, value)
            }
          }
        })
      ])
    }
    return m('.input-group.mb-2', { key: prop.id }, [
      m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
      m(`input.form-control#input_${prop.id}`, {
        type: 'text',
        autocomplete: 'new-password',
        required: prop.required,
        value: this.employee_.getProperty(prop.name),
        placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязательно для заполнения',
        oninput: event => {
          event.target.classList.remove('is-invalid')
          const value = event.target.value
          if (value === '') {
            delete this.employee_.deleteProperty(prop.name)
          } else {
            this.employee_.setProperty(prop.name, value)
          }
        }
      }),
      prop.type === 'integer'
        ? m('.invalid-feedback', 'Введите число')
        : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
    ])
  }

  createControlButtons() {
    if (this.editForm_) {
      return [
        m('button.btn.btn-outline-dark.mr-2#save_employee_btn', { type: 'submit' }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.far.fa-save#save_employee_btn')),
        m('button.btn.btn-outline-danger#delete_employee_btn', {
          type: 'button',
          onclick: () => {
            this.deleteDialog_ = m(ConfirmDialog, {
              question: `Сотрудник ${this.employee_.full_name} будет удалён. Продолжить?`,
              on_confirm_cb: () => this.onDeleteEmployee(),
              on_cancel_cb: () => { this.deleteDialog_ = null; m.redraw() },
              id: 'deleteDialog'
            })
          }
        }, m('i.fas.fa-trash-alt'))
      ]
    }

    return m('button.btn.btn-outline-success', { type: 'submit' }, this.saving_ ? m('.spinner-grow.spinner-grow-sm') : m('i.fa.fa-plus#create_employee_btn'))
  }

  getIntersectingPoints(adddedProfiles, selectedProfile) {
    const points = []
    const profiles = []

    adddedProfiles.forEach(profile => {
      const intersection = profile.access_points
        .filter(point => selectedProfile.access_points
          .map(({ uuid }) => uuid).includes(point.uuid))
      if (intersection.length) {
        profiles.push(selectedProfile, profile)
      }

      points.push(...intersection.map(({ uuid }) => this.pointsMap.get(uuid)))
    })

    return {
      points: [...new Set(points)],
      profiles: [...new Set(profiles.map(({ name }) => name))]
    }
  }

  addProfile() {
    this.myAccessProfiles_.push(this.selectedProfile_)
    this.notAddedProfiles_ = this.notAddedProfiles_.filter(({ uuid }) => uuid !== this.selectedProfile_.uuid)
    this.selectedProfile_ = this.notAddedProfiles_[0]
  }

  showIntersectingPointsDialog(intObj, confirmFn) {
    this.profileAddingDialog = m(CustomDialog, {
      header: `Добавление профиля "${this.selectedProfile_.name}"`,
      body: m('', [m('', 'Пересечение точек прохода:'), m('b', intObj.points.join(', ')), m('', 'В назначенных профилях:'), m('b', intObj.profiles.join(', '))]),
      confirmBtnText: 'Добавить',
      confirmCb: () => {
        confirmFn()
        this.profileAddingDialog = null
      },
      cancelCb: () => { this.profileAddingDialog = null },
    })
  }

  createVaildTimeControl(profile) {
    return m('.input-group.mt-2.mb-1.flex-nowrap',
      m('.input-group-prepend',
        m('.input-group-text', 'Время действия')),
      m('.input-group.with-prepend',
        m('span.input-group-text.bg-light.ml-1', { style: 'cursor: default' }, 'C'),
        // this.createDateInput({}),
        m(DateTimeInput, {
          date_time: DateTime.fromMillis(+profile.from),
          // max_date_time: {},
          on_change: dt => { profile.from = dt.toMillis().toString() }
        })),
      m('span.input-group-text.bg-light.ml-1', { style: 'cursor: default' }, '-'),
      m('.input-group.with-prepend',
        m('span.input-group-text.bg-light.ml-1', { style: 'cursor: default' }, 'По'),
        profile.to === 'UNLIMITED'
          ? m('button.ml-2', {
            class: 'button btn btn-outline-success',
            onclick: () => {
              profile.to = DateTime.local().toMillis().toString()
              m.redraw()
            }
          }, m('i.fas.fa-plus'))
        // this.createDateInput({}),
          : m(DateTimeInput, {
            date_time: DateTime.fromMillis(+profile.to),
            // max_date_time: {},
            on_change: dt => {
              profile.to = dt.toMillis().toString()
            }
          }),
        profile.to !== 'UNLIMITED' && m('button.ml-2', {
          class: 'button btn btn-outline-danger',
          onclick: () => {
            profile.to = 'UNLIMITED'
            m.redraw()
          }
        }, m('i.fas.fa-times'))))
  }

  createProfileAddInput() {
    return m('.input-group.mt-2.mb-4',
      m('.input-group-prepend',
        m('.input-group-text', 'Профиль доступа')),
      m('select.custom-select', {
        oninput: m.withAttr('value', value => {
          const found = this.notAddedProfiles_.find(({ uuid }) => uuid === value)
          this.selectedProfile_ = found
        })
      }, [
        this.notAddedProfiles_.map(profile => m('option', {
          key: profile.uuid,
          placeholder: 'Выберете значение',
          selected: profile.uuid === this.selectedProfile_.uuid,
          value: profile.uuid,
        }, profile.name))
      ]),

      m('button.ml-2', {
        class: 'button btn btn-outline-success',
        onclick: async (event) => {
          event.preventDefault()
          if (!this.selectedProfile_ || !this.notAddedProfiles_.length || this.myAccessProfiles_.length >= 5) return
          const intObj = this.getIntersectingPoints(this.myAccessProfiles_, this.selectedProfile_)

          if (intObj.profiles.length) {
            this.showIntersectingPointsDialog(intObj, () => { this.addProfile() })
          } else {
            this.addProfile()
          }
        }
      }, m('i.fas.fa-plus')))
  }

  createProfileInput(selectedProfile, i) {
    return m('', [m('.input-group.mt-2.mb-1',
      m('.input-group-prepend',
        m('.input-group-text', 'Профиль доступа')),
      m('select.custom-select', {
        id: selectedProfile.uuid,
        oninput: m.withAttr('value', value => {
          const found = this.notAddedProfiles_.find(({ uuid }) => uuid === value)
          const intObj = this.getIntersectingPoints(this.myAccessProfiles_, found)

          if (intObj.profiles.length) {
            this.showIntersectingPointsDialog(intObj, () => { this.myAccessProfiles_[i] = found })
          } else {
            this.myAccessProfiles_[i] = found
          }
        })
      }, [
        [selectedProfile, ...this.notAddedProfiles_].map(profile => m('option', {
          placeholder: 'Выбирете значение',
          key: profile.uuid,
          selected: profile.uuid === selectedProfile.uuid,
          value: profile.uuid
        }, profile.name))
      ]),

      m('button.ml-2', {
        class: 'btn btn-outline-danger',
        onclick: event => {
          event.preventDefault()
          this.myAccessProfiles_ = this.myAccessProfiles_.filter(({ uuid }) => uuid !== selectedProfile.uuid)
          this.notAddedProfiles_.push(selectedProfile)
        }
      }, m('i.fas.fa-trash-alt'))),

    this.createVaildTimeControl(selectedProfile, i)
    ])
  }

  createExpandArrow() {
    const isProfileCosed = this.isProfileClosed_
    return m('label.', {
      type: 'div',
      style: {
        display: 'flex', justifyContent: 'flex-end', userSelect: 'none', cursor: 'pointer', color: '#8c8c8c',
      },
      onclick: () => {
        if (!this.myAccessProfiles_.length) return
        this.isProfileClosed_ = !this.isProfileClosed_
      },
      title: isProfileCosed ? 'Свернуть' : 'Развернуть'
    }, ['Настройки доступа',
      m(ExpandArrow, {
        isExpanded: isProfileCosed,
        icon: '.fas.fa-chevron-',
        openName: 'down',
        closeName: 'up',
        style: {
          width: '16px',
          height: '16px',
          verticalAlign: 'middle',
          textAlign: 'center',
          marginLeft: '5px'
        }
      })
    ])
  }

  createEmployeeView() {
    return m(
      'form.card.shadow',
      {
        style: 'max-width: 720px',
        onsubmit: event => {
          event.preventDefault()
          this.onSubmit()
        }
      },
      [
        m('.card-header.d-flex.align-items-center', [
          m('h4.flex-grow-1', 'Личные данные сотрудника'),
          this.createControlButtons()
        ]),
        m('.card-body', [
          this.employee_.banned ? m('.text-danger.mb-2', 'Пользователь заблокирован') : null,

          this.props_.map(prop => this.createPropInput(prop)),

          this.createExpandArrow(),
          this.isProfileClosed_
            ? m('.mb-4', [m(TextInput, {
              name: 'Профиль доступа',
              model: { text: this.myAccessProfiles_.map(({ name }) => name).join(', ') },
              model_prop: 'text',
              disabled: true,
              styles: { color: '#8c8c8c' }
            })])
            : m('', [
              this.myAccessProfiles_.map((profile, i) => this.createProfileInput(profile, i)),
              this.createProfileAddInput()]),

          // Access points select
          m('.input-group.mb-2', m(SelectByName, {
            Model: AccessPoints,
            on_select_cb: point => {
              if (point) {
                this.employee_.access_point = point.uuid
              } else {
                this.employee_.access_point = ''
              }
            },
            on_error_cb: err => {
              if (err.status === 401) {
                m.route.set('/login')
                return
              }
              this.status_.error = `Ошибка при загрузке данных: ${err.message}`
            },
            selected_uuid: this.employee_.access_point,
            label: 'Личная точка прохода'
          })),

          // Authorization user
          AuthService.role === 'admin'
            ? [
              // Auth user
              m('.input-group.mb-2', [
                m('.input-group-prepend', m('.input-group-text', 'Пользователь для входа в систему')),
                m('select.custom-select', {
                  value: this.authUser_ ? this.authUser_.login : '',
                  oninput: m.withAttr('value', value => {
                    const found = this.authUsers_.find(user => user.login === value)
                    if (found) {
                      this.authUser_ = found
                    } else {
                      this.authUser_ = null
                    }
                  })
                }, [
                  m('option', {
                    value: '',
                    selected: !!this.authUser_
                  }),
                  this.authUsers_.map(user => m('option', {
                    value: user.login,
                    selected: this.authUser_ && this.authUser_.login === user.login
                  }, user.login))
                ])
              ]),

              // Pin code
              m('.input-group.mb-2', [
                m('.input-group-prepend', m('.input-group-text', 'Пин код')),
                m('input.form-control', {
                  type: 'password',
                  value: this.employee_.pin,
                  autocomplete: 'new-password',
                  id: 'pin_code_input',
                  oninput: event => {
                    const value = event.target.value
                    if (value.length > 8) {
                      return
                    }
                    this.employee_.pin = value
                    if (value && value.length < 4) {
                      event.target.classList.add('is-invalid')
                    } else {
                      event.target.classList.remove('is-invalid')
                    }
                  }
                }),
                m('.invalid-feedback', 'Пин код должен содержать не менее 4 символов')
              ])
            ]
            : null,

          // car number
          m('.mb-4', [
            m(TextInput, {
              name: 'Номер автомобиля',
              model: this.employee_,
              model_prop: 'car_number',
              validation: {
                callback: (value) => Validations.carNumber(value),
                text: 'Неверный формат'
              }
            })
          ]),

          // biometry reader
          this.createBiometryView(),

          // Ban button
          this.employee_.banned
            ? m('button.btn.btn-block.btn-outline-success', {
              type: 'button',
              onclick: () => {
                this.employee_.banned = false
                this.onSubmit()
              }
            }, 'Разблокировать')
            : m('button.btn.btn-block.btn-outline-danger', {
              type: 'button',
              onclick: () => {
                this.employee_.banned = true
                this.onSubmit()
              }
            }, 'Заблокировать')
        ]) // card-body
      ]
    )
  }

  createProfileSelect() {
    return m('.input-group.mb-2', [
      m('.input-group-prepend', m('span.input-group-text', 'Профиль доступа')),
      m('select.form-control', {
        oninput: m.withAttr('value', value => {
          this.employee_.access_profile = value
        }),
        value: this.employee_.access_profile,
        'aria-label': 'access_profile',
        'aria-describedby': 'access_profile'
      }, [
        m('option', { selected: this.employee_.access_profile === '', value: '' }),
        this.profiles_.map(profile => m('option', {
          key: profile.uuid,
          value: profile.uuid,
          selected: this.employee_.access_profile === profile.uuid,
        }, profile.name))
      ])
    ])
  }

  createCardsView() {
    return m('ul.mb-1.list-group.list-group-flush[data-toggle=buttons]', [
      this.myCards_.map(card => [
        m(
          'li.list-group-item.d-flex.align-items-center.justify-content-between.staff-edit__cards-list-card',
          {
            key: `card#${card.code}`,
            class: this.newCardsCode.includes(card.code) ? 'staff-edit__cards-list-card-new' : ''
          },
          this.createRadioButton(card),
          m(`a[href=/card/${card.code}].mr-2.align-middle.staff-edit__cards-list-link`, { oncreate: m.route.link }, `${card.code} - уровень ${card.privilege}`),
          m('button.btn.btn-outline-danger.btn-sm.float-right', { type: 'button', onclick: () => this.onDetachCard(card) }, m('i.fas.fa-trash-alt'))
        )
      ])
    ])
  }

  createRadioButton(card) {
    const employee = this.employee_
    const isSelected = !!employee.biometry_card_code && card.code === employee.biometry_card_code

    if (employee.biometry_models.length) {
      return m(`.btn.btn-outline-success.active-pulse${isSelected ? '.active' : ''}`, {
        onclick: () => {
          m.redraw()
          if (isSelected) {
            employee.deleteBiometryCardCode()
              .then(() => this.updateEmployee())
              .catch(err => { this.status_.error = `Ошибка при отвязке биометрии от карты: ${err.message}` })
          } else {
            employee.changeBiometryCardCode(card.code)
              .then(() => this.updateEmployee())
              .catch(err => { this.status_.error = `Ошибка при изменении биометрической карты: ${err.message}` })
          }
        }
      }, 'bio')
    }

    return null
  }

  createBiometryView() {
    const disabled = !this.employee_.biometry_models.length

    return m('.mb-4', [
      m('.d-flex.mb-2', [
        m(TextInput, {
          name: 'Модели считывателей биометрии',
          model: { text: this.employee_.biometry_models.join(', ') },
          model_prop: 'text',
          disabled: true
        }),
        m('', {
          'data-toggle': 'tooltip',
          'data-placement': 'bottom',
          title: 'Обновление баз данных сотрудников на биометрических считывателях'
        }, m('button.btn.btn-outline-secondary.ml-1', {
          type: 'button',
          onclick: () => {
            const biometry = this.biometry_
            const dialog = biometry.dialog
            dialog.status = 'loading'
            dialog.displayType = 'subdevicesUpdate'

            this.setSubdevicesUpdate()
              .then(() => this.setBiometryReadersInUse())
              .then(() => {
                this.checkReadersStatus()
                if (dialog.status === 'loading') { dialog.status = 'opened' }
                m.redraw()
              })
          },
        }, m('i.fas.fa-upload')))
      ]),

      m('.d-flex', [
        m('button.btn.btn-outline-primary.flex-fill', {
          type: 'button',
          onclick: async () => {
            await this.setBiometryReadersInUse()
            this.biometry_.dialog.displayType = 'add'
            m.redraw()
          }
        }, 'Добавить биометрию'),
        m('button.btn.btn-outline-danger.flex-fill.ml-1.mr-1', {
          type: 'button',
          onclick: () => {
            this.biometry_.dialog.displayType = 'delete'
            m.redraw()
          },
          disabled
        }, 'Удалить биометрию'),
        m('button.btn.btn-outline-danger.flex-fill', {
          type: 'button',
          onclick: () => {
            this.biometry_.dialog.displayType = 'deleteAll'
            m.redraw()
          },
          disabled
        }, 'Удалить все биометрии'),
      ])
    ])
  }

  createBiometryDialog() {
    const biometry = this.biometry_
    const dialog = biometry.dialog
    const employee = this.employee_

    const confirmAdd = () => {
      dialog.status = 'opened'
      dialog.description = 'Ожидается ответ от считывателя...'
      dialog.showSpinner = true

      employee.createBiometry(dialog.readerUuid, dialog.cardCode)
        .then(() => this.setBiometryReadersInUse())
        .then(() => { this.updateEmployee() })
        .catch(err => {
          notification.addError({
            header: 'Ошибка при создании биометрии',
            body: err.message
          })
        })
    }
    const cancelCb = () => {
      this.closeBiometryDialog()
    }

    switch (dialog.displayType) {
      case 'add':
        this.checkReadersStatus()

        return m(CustomDialog, {
          header: 'Считывание биометрических данных',
          showConfirmBtn: false,
          showCancelBtn: false,
          cancelCb,
          body: this.createAddBiometryDialogBody(),
          footer: [
            m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => cancelCb() }, dialog.status === 'finished' ? 'Ок' : 'Закрыть'),
            m(
              'button.btn.btn-outline-primary.ml-2',
              {
                type: 'button',
                disabled: !dialog.readerUuid || this.isReaderInUseForCurrentEmployee() || (!this.isReaderInUseForCurrentEmployee() && this.isReaderInUse(dialog.readerUuid)),
                onclick: () => confirmAdd(),
              },
              'Включить режим считывания биометрии'
            )
          ]
        })

      case 'delete':
        return m(
          CustomDialog,
          {
            header: 'Выберите модель считывателя для удаления',
            showConfirmBtn: false,
            showCancelBtn: false,
            cancelCb,
            body: [
              m('.mb-4', [
                m(CheckListInput, {
                  options: employee.biometry_models.map(model => ({ name: model, value: model })),
                  model: dialog,
                  model_prop: 'readerModels'
                })
              ])
            ],
            footer: [
              m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => cancelCb() }, 'Отмена'),
              m(
                'button.btn.btn-outline-danger.ml-2',
                {
                  type: 'button',
                  disabled: !dialog.readerModels.length || dialog.showSpinner,
                  onclick: async () => {
                    dialog.showSpinner = true

                    await Promise.all(
                      dialog.readerModels.map(async (model) => this.employee_.deleteBiometry(model)
                        .catch(err => {
                          this.status_.clear()
                          this.status_.error = `Ошибка при удалении биометрии ${model}: ${err.message}`
                        }))
                    )
                    this.updateEmployee()
                    this.closeBiometryDialog()
                  }
                },
                'Удалить'
              )
            ]
          }
        )

      case 'deleteAll':
        return m(CustomDialog, {
          header: 'Удалить все модели считывателей?',
          cancelCb,
          confirmCb: () => {
            dialog.showSpinner = true
            employee.biometry_models = []
            employee.biometry_card_code = ''
            employee.deleteBiometry()
              .then(() => {
                this.closeBiometryDialog()
              })
              .catch(err => {
                this.status_.clear()
                this.status_.error = `Ошибка при удалении биометрии: ${err.message}`
              })
          }
        })

      case 'subdevicesUpdate':
        return m(CustomDialog, {
          header: 'Обновление баз данных сотрудников на биометрических считывателях',
          showCancelBtn: dialog.status !== 'finished',
          showCancelCross: !this.hasBiometry(),
          cancelBtnDisabled: dialog.status === 'inProcess',
          confirmBtnDisabled: dialog.status === 'inProcess' || !!biometry.readersInUse.length,
          confirmBtnText: dialog.status === 'finished' ? 'Ок' : 'Обновить',
          confirmCb: dialog.status === 'finished'
            ? () => { this.closeBiometryDialog() }
            : () => {
              dialog.status = 'loading'
              BiometryModel.updateAllSubdevices()
                .then(() => {
                  dialog.status = 'finished'
                })
                .catch(err => {
                  dialog.mErrors.set('error', err)
                  dialog.status = 'finished'
                  notification.addError({
                    header: `Ошибка ${err.status} при попытке начать обновление`,
                    body: err.message
                  })
                })
            },
          cancelCb,
          body: this.createSubdeviceUpdateDialogBody()
        })

      default:
        return null
    }
  }

  createAddBiometryDialogBody() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    return [
      m('.mb-2', [
        m(SelectInput, {
          name: 'Биометрический считыватель',
          model: dialog,
          model_prop: 'readerUuid',
          options: biometry.options,
          disabled: this.isReaderInUseForCurrentEmployee()
        })
      ]),
      m('.mb-4', [
        m(SelectInput, {
          name: 'Карта сотрудника',
          model: dialog,
          model_prop: 'cardCode',
          disabled: this.isReaderInUseForCurrentEmployee(),
          options: [
            this.emptyOption_,
            ...this.myCards_.map(card => ({ name: card.code, value: card.code })),
            this.createVirtualCardOption_
          ],
        })
      ]),
      (
        (dialog.status && (this.isReaderInUse(dialog.readerUuid) || biometry.sseData.biometry_uuid === dialog.readerUuid))
        || biometry.subdevicesUpdate.status === 'STARTED'
      )
        ? m(
          '.d-flex.align-items-center', { style: { height: '36px' } },
          [
            m('.text-md-center', { style: { width: '64px' } }, [
              dialog.showSpinner ? m('.spinner-border.spinner-border-sm.mx-4') : null,
              dialog.showTimer ? m(PieTimer, { seconds: 60 }) : null,
              dialog.status === 'finished' ? m('i.fas.fa-check-circle.text-success.fa-2x') : null,
              dialog.status === 'error' ? m('i.fas.fa-exclamation-triangle.text-danger.fa-2x') : null,
            ]),
            m('.font-weight-bold', dialog.description)
          ]
        )
        : m('', { style: { height: '36px' } })
    ]
  }

  createSubdeviceUpdateDialogBody() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    switch (dialog.status) {
      case 'loading':
        return m(
          '.mx-5',
          m('.text-center', m('.spinner-border.text-secondary.m-5'))
        )

      case 'opened':
        return (biometry.subdevicesUpdate.status !== 'STARTED' && biometry.readersInUse.length)
          ? m('.d-flex.align-items-center.mx-4', [
            m('.spinner-border.text-primary.mr-4'), m('.font-weight-bold', dialog.description)
          ])
          : m(
            '.mx-5',
            'Обновление может занять несколько минут, в это время все считыватели биометрии не будут работать. Вы уверены что хотите продолжить?'
          )

      case 'inProcess':
        return [
          m('.mb-4', m(ProgressBar, {
            progress: dialog.progress.toFixed(2),
            stage: dialog.status === 'inProcess' ? 'Идет обновление' : null
          })),
          this.createBiometryUpdateAccordion(),
        ]

      case 'finished':
        if (dialog.mErrors.size) {
          return [
            m(
              '.d-flex.align-items-center.mb-4', { style: { height: '36px' } },
              [
                m('.text-md-center', { style: { width: '64px' } }, [
                  m('i.fas.fa-exclamation-triangle.text-danger.fa-2x'),
                ]),
                m('.font-weight-bold', 'Обновление завершено с ошибками:')
              ],
            ),
            m(
              '',
              { style: 'max-height: 640px' },
              this.createBiometryUpdateErrorsList()
            ),
          ]
        }
        return m(
          '.d-flex.align-items-center', { style: { height: '36px' } },
          [
            m('.text-md-center', { style: { width: '64px' } }, [
              m('i.fas.fa-check-circle.text-success.fa-2x'),
            ]),
            m('.font-weight-bold', 'Обновление успешно завершено!')
          ]
        )

      default:
        return []
    }
  }

  createBiometryUpdateAccordion() {
    const biometry = this.biometry_
    const isExpanded = false

    return m('#biometryAccordion', [
      // header
      m('.card', [
        m(
          `#biometryAccordionHeader.card-body.form-inline[data-toggle=collapse][data-target=#biometryAccordionCollapse][aria-expanded=${isExpanded}][aria-controls=biometryAccordionCollapse]`,
          {
            onclick: e => {
              const caret = e.currentTarget.querySelector('i')
              caret.className = caret.className.replace(/right|down/, match => (match === 'right' ? 'down' : 'right'))
            }
          },
          [
            m(`i.fas.fa-caret-${isExpanded ? 'down' : 'right'}`, {
              style: {
                marginRight: '4px',
                width: '16px',
                height: '16px',
                verticalAlign: 'middle',
                textAlign: 'center'
              }
            }),
            'Состояние обновления считывателей'
          ]
        ),
        // body
        m(
          '#biometryAccordionCollapse.collapse.card-body.overflow-auto-y.pt-2[aria-labelledby=biometryAccordionHeader][data-parent=#biometryAccordion]',
          { style: 'max-height: 640px' },
          [
            biometry.subdevicesUpdate.devices.map(reader => m('.mb-2.mx-2', m(
              ProgressBar,
              {
                progress: reader.progress.toFixed(2),
                stage: biometry.models.find(model => model.uuid === reader.device_uuid)?.name,
                styleClass: reader.error_status ? '.bg-danger' : ''
              }
            )))
          ]
        )
      ]),
    ])
  }

  createBiometryUpdateErrorsList() {
    const biometry = this.biometry_
    const dialog = biometry.dialog

    return Array.from(dialog.mErrors).map(([readerUuid, errStatus]) => m(
      '.alert.alert-danger.alert-dismissable.fade.show',
      `Считыватель ${biometry.models.find(model => model.uuid === readerUuid)?.name}. ${errStatus}`
    ))
  }

  onDeleteEmployee() {
    this.status_.clear()
    this.operationSuccess_ = false

    m.render(document.getElementById('delete_employee_btn'), m('.spinner-grow.spinner-grow-sm'))
    this.employee_.delete()
      .then(() => {
        m.route.set('/staff')
        this.operationSuccess_ = true
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Ошибка при удалении сотрудника: ${err.message}`
        const e = document.getElementById('delete_employee_btn')
        if (e) { m.render(e, m('i.fa.fa-trash-alt')) }
      })
  }

  onAttachCard(card) {
    if (!card.user_uuid) {
      this.employee_.addCard(card)
      if (this.editForm_) { this.onSaveEmployee() }
      this.myCards_.push(card)
      this.loadCards()
    } else { this.status_.error = 'Ошибка при сохранении данных: Одна или несколько из предоставленных карт уже подключены к другому пользователю' }
  }

  addNewCardCodeToArray(cardCode) {
    this.newCardsCode.push(cardCode)
  }

  view() {
    return m('employee_edit', [
      m('#staff_edit_status_container'),
      this.operationSuccess_ ? m('#operation_success') : null,
      m('.row', [
        m('.col-auto.col-lg-4.text-center', [
          // Photo
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4#photo_caption', 'Фото сотрудника')),
            m('.card-body.px-2', [
              m('#photo_picker_container'),
            ]) // card-body
          ]), // card

          // Cards
          m('.card.shadow.mb-4', [
            m('.card-header', m('h4', 'Управление картами')),
            m(StaffCardsSelect, {
              on_error_cb: message => { this.status_.error = message },
              on_card_add_cb: card => this.onAttachCard(card),
              on_new_card_set_color_cb: card => this.addNewCardCodeToArray(card)
            }),
            this.createCardsView(),
          ]) // card
        ]), // col

        m('.col-lg', [
          this.createEmployeeView(),
          this.deleteDialog_
        ]),

        this.createBiometryDialog(),
        this.profileAddingDialog,
      ]), // row
    ])
  }
}
