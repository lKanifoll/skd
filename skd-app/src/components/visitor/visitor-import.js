import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import Papa from 'papaparse'
import { DateTime } from 'luxon'
import VisitorModel from '../../models/visitor'
import DirectoryModel from '../../models/directory'
import AccessProfileModel from '../../models/access-profile'
import ImageModel from '../../models/image'
import Status from '../status'
import DropdownInput from '../dropdown-input'
import Log from '../common/log/log'
import LogAccordion from '../common/log/log-accordion/view'
import CustomDialog from '../common/custom-dialog'
import ProcessPanel from '../common/process-panel'
import TableExporter from '../common/table-exporter'
import Util from '../../utils/util'
import TextInput from '../common/controls/text-input'
import AuthService from '../../services/auth'
import IdentifierModel from '../../models/identifier'
import DateTimeInput from '../date-time/date-time-input'

const WIDTH = 320
const HEIGHT = 240
const LOGGER_PAGE_SIZE = 100

function capFirst(string) {
  if (!string) { return string }
  return string.charAt(0).toLocaleUpperCase() + string.slice(1).toLocaleLowerCase()
}

function drawImageProp(ctx, image) {
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  if (image.width <= WIDTH && image.height <= HEIGHT) { ctx.drawImage(image, 0, 0, WIDTH, HEIGHT); return }

  let x = 0
  let y = 0
  let width = WIDTH
  let height = HEIGHT
  if (image.width / WIDTH >= image.height / HEIGHT) {
    height = (image.height * WIDTH) / image.width
    y = (HEIGHT - height) / 2
  } else {
    width = (image.width * HEIGHT) / image.height
    x = (WIDTH - width) / 2
  }

  ctx.drawImage(image, 0, 0, image.width, image.height, x, y, width, height)
}

export default class VisitorImport {
  constructor() {
    /**
     * Import data format
     * @type {String}
     */
    this.format_ = 'CSV'

    /**
     * Import file
     * @type {File}
     */
    this.file_ = null

    /**
     * Processing data
     * @type {boolean}
     */
    this.loading_ = false

    /**
     * CSV fields delimeter
     * @type {String}
     */
    this.delimiter_ = ';'

    /**
     * Flag, which indicates generating new identifiers to new visitors
     * @type {Boolean}
     */
    this.generateIdentifiers = false

    /**
     * Operations execution status
     * @type {Status}
     */
    this.status_ = new Status()

    /**
     * Import employees data array
     * @type {Array<string|object[]>}
     */
    this.importData_ = []

    /**
     * Import data columns to make internal and export params accordance
     * @type {string[]}
     */
    this.importCols_ = []

    /**
     * Staff properites
     * @type {StaffPropertyModel[]}
     */
    this.props_ = [{
      name: 'surname',
      display_name: 'Фамилия',
      required: true,
      default: true,
      import_default: ''
    },
    {
      name: 'name',
      display_name: 'Имя',
      required: true,
      default: true,
      import_default: ''
    },
    {
      name: 'second_name',
      display_name: 'Отчество',
      default: true,
      import_default: ''
    },
    {
      name: 'identifier_format',
      display_name: 'Формат',
      default: true,
      import_default: 'qr'
    },
    {
      name: 'code',
      display_name: 'Код',
      default: true,
      import_default: ''
    },
    {
      name: 'company',
      display_name: 'Компания',
      default: true,
      import_default: ''
    },
    {
      name: 'car_number',
      display_name: 'Номер автомобиля',
      default: true,
    },
    {
      name: 'comment',
      display_name: 'Комментарий',
      default: true
    },
    {
      name: 'first_access',
      display_name: 'Время первого прохода',
      default: true
    },
    {
      name: 'last_access',
      display_name: 'Время последнего прохода',
      default: true
    },
    {
      name: 'status',
      display_name: 'Статус',
      default: true
    }]

    this.defaultPrivilege_ = 1
    this.defaultDisposable_ = false
    this.defaultFormat_ = 'qr'
    this.defaultNoExpireDelete_ = false
    this.defaultActiveFrom_ = DateTime.local().startOf('day').toMillis()
    this.defaultActiveTo_ = DateTime.local().plus({ days: 1 }).endOf('day').toMillis()
    this.defaultComment_ = `Добавлена ${AuthService.login} ${DateTime.local()}`

    /**
     * Present directories
     * @type {DirectoryModel[]}
     */
    this.dirs_ = []

    /**
     * Present acces profiles
     * @type {AccessProfileModel[]}
     */
    this.profiles_ = []

    /**
     * UUID field mapping in import data
     * @type {number}
     */
    this.uuidMapping_ = -1

    /**
     * Generate UUID instead of getting from import data
     * @type {boolean}
     */
    this.generateUuid_ = true

    /**
     * Use surname and name to find duplicates
     * @type {boolean}
     */
    this.checkSn_ = false

    /**
     * Property to check duplicates
     * @type {StaffPropertyModel||null}
     */
    this.dupProp_ = null

    /**
     * Import operation current progress
     * @type {number}
     */
    this.progress_ = 0

    /**
     * Replace present employeese data with import data flag
     * @type {boolean}
     */
    this.replacePresent_ = true

    /**
     * Append unknown values from import to directories flag
     * @type {boolean}
     */
    this.appendDicts_ = true

    /**
     * Skip header flag when importing
     * @type {boolean}
     */
    this.skipHeader_ = true

    /**
     * Create unknown access profiles from import flag
     * @type {boolean}
     */
    this.createProfiles_ = false

    /**
     * Default access profile
     * @type {boolean}
     */
    this.defaultProfile_ = null

    /**
     * Access profile field mapping in import data
     * @type {number}
     */
    this.profileMapping_ = -1

    /**
     * Add new cards flag
     * @type {boolean}
     */
    this.createCards_ = false

    /**
     * Cards field mapping on import data
     * @type {number}
     */
    this.cardsMapping_ = -1

    /**
     * Image path field mapping on import data
     * @type {number}
     */
    this.imageMapping_ = -1

    /**
     * Personal access point uuid path field on import data
     * @type {number}
     */
    this.accessPointMapping_ = -1

    /**
     * On component removing stop flag
     * @type {boolean}
     */
    this.stop_ = false

    /**
     * On component removing pause flag
     * @type {boolean}
     */
    this.pause_ = false

    this.skipIteration_ = false

    /**
     * Input file encoding
     * @type {String}
     */
    this.encoding_ = 'UTF-8'

    this.photoAccordance_ = {}
    this.photoFiles_ = []

    this.importing_ = false

    this.fullNameMode = 1
    this.fullNameMapping_ = -1
    this.fullNameMask = 1
    this.fullNameParse_Warning = false

    this.importState_ = {
      iteration: 0,
      imported: 0,
      replaced: 0
    }
    this.oldState_ = {
      modifiedEmployee: {}
    }
    this.logDialogState_ = {
      body: null,
      isExist: false,
      isActive: false,
      showSpinner: false,
      nums: {
        order: undefined,
        rowNum: undefined,
        msgNum: undefined
      }
    }
    this.modifiedEmployee_ = {
      instance: null,
      model: null
    }
    this.log_ = new Log({
      pauseFunc: () => this.onPause_(),
      isExceptionPaused: false
    })
    this.exceptionRows_ = []
    this.showWarningLog = false
    this.shownWarningElements = []
    this.page = 1
    this.cardCodeFormat_ = '10'
    this.onLeave_ = event => {
      if (this.loading_ || this.importing_) {
        const msg = 'Процесс импорта ещё не закончен, вы уверены, что хотите уйти?'
        event.preventDefault()
        event.returnValue = msg
        return msg
      }

      return undefined
    }
  }

  oncreate() {
    window.addEventListener('beforeunload', this.onLeave_)

    m.mount(document.getElementById('visitor_import_status'), this.status_)
    this.stop_ = false
    this.importing_ = false
    DirectoryModel.loadAll()
      .then(dirs => {
        this.dirs_ = dirs
        return AccessProfileModel.loadAll()
      })
      .then(profiles => {
        this.profiles_ = profiles
        // return StaffPropertyModel.loadAll()
      })
      // .then(props => {
      //   this.props_ = props
      //   this.props_.forEach(prop => {
      //     if (prop.type === 'directory_entry') {
      //       const dir = this.dirs_.find(item => item.name === prop.value_directory)
      //       if (!dir) { return }
      //       prop.import_default = dir.values.length && prop.required ? dir.values[0] : ''
      //     }
      //     prop.mapping = -1
      //   })
      // })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/visitors/import' }); return }
        this.status_.error = `Ошибка при загрузке данных: ${err.message}`
      })
  }

  onremove() {
    window.removeEventListener('beforeunload', this.onLeave_)

    m.mount(document.getElementById('visitor_import_status'), null)
    this.stop_ = true
  }

  onupdate() {
    const modifiedEmployee = this.modifiedEmployee_
    const oldState = this.oldState_
    const oldModifiedEmployee = oldState.modifiedEmployee

    if (modifiedEmployee.model && modifiedEmployee.instance) {
      // update this.modifiedEmployee.instance
      Object.keys(modifiedEmployee.model).forEach(key => {
        modifiedEmployee.instance.setProperty(key, modifiedEmployee.model[key])
      })

      if (modifiedEmployee.model.uuid && (oldModifiedEmployee.model?.uuid !== modifiedEmployee.model.uuid)) {
        this.checkEmployeeExistence(modifiedEmployee.model.uuid)
      }

      oldModifiedEmployee.model = { ...modifiedEmployee.model }
    }
  }

  onBrowse_(files) {
    this.onStop_()
    this.importData_ = []
    this.importCols_ = []
    this.file_ = files.length ? files[0] : null
  }

  onStop_() {
    this.progress_ = 0
    this.importing_ = false
    this.stop_ = true
    this.pause_ = false
    this.exceptionRows_ = []
    this.log_.clear()
    this.importState_ = {
      iteration: 0,
      imported: 0,
      replaced: 0
    }
  }

  onPause_() {
    this.pause_ = true
  }

  readImportFile() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = event => resolve(event.target.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this.file_, this.encoding_)
    })
  }

  async onUpload() {
    if (!this.file_) { return }

    this.importState_ = {
      iteration: 0,
      imported: 0,
      replaced: 0
    }

    this.loading_ = true
    this.progress_ = 0
    try {
      const data = await this.readImportFile()
      if (this.format_ === 'JSON') {
        this.importData_ = JSON.parse(data)
      } else {
        this.importData_ = Papa.parse(data, { delimeter: this.delimiter_, skipEmptyLines: true }).data
        this.importCols_ = this.importData_[0]
        if (this.generateUuid_) {
          this.uuidMapping_ = -1
          this.fullNameMapping_ = this.importCols_.length ? 0 : -1
        } else {
          this.uuidMapping_ = this.importCols_.length ? 0 : -1
          this.fullNameMapping_ = this.importCols_.length > 1 ? 1 : -1
        }
        for (let i = 0; i < this.importCols_.length - 1 && i < this.props_.length; ++i) {
          this.props_[i].mapping = this.uuidMapping_ === -1 && this.fullNameMapping_ === -1 ? i : i + 1
        }

        let left = this.importCols_.length - this.props_.length
        this.profileMapping_ = left > 0 ? this.props_.length + 1 : -1
        --left
        this.imageMapping_ = left > 0 ? this.props_.length + 2 : -1
      }
    } catch (err) {
      this.status_.error = `Ошибка при загрузке файла импорта: ${err.message}`
    }

    this.loading_ = false
    m.redraw()
  }

  validateDefaultParams() {
    let valid = true
    for (const prop of this.props_) {
      if (prop.default) { continue }

      let ok = true
      const value = prop.import_default
      if (prop.required && !value) {
        ok = false
      }

      if (prop.type === 'directory_entry' && prop.required && value) {
        const dir = this.dirs_.find(item => item.name === prop.value_directory)
        if (dir && dir.values.find(item => item === value) === undefined) {
          ok = false
        }
      }

      if (prop.type === 'integer' && value) {
        const int = Number.parseInt(value, 10)
        if (Number.isNaN(int) || int === null) {
          ok = false
        } else {
          prop.import_default = int
        }
      }

      if (!ok) {
        const element = document.getElementById(`input_${prop.id}`)
        if (element) { element.classList.add('is-invalid') }
        valid = false
      }
    }

    return valid
  }

  saveLocalLogImport(employee) {
    let ls = localStorage.getItem('importPersonalLog')
    if (!ls) {
      localStorage.setItem('importPersonalLog', JSON.stringify([employee]))
    } else {
      ls = JSON.parse(ls)
      ls.push(employee)
      localStorage.setItem('importPersonalLog', JSON.stringify(ls))
    }
  }

  deleteLocalLogImport(uuid) {
    let ls = localStorage.getItem('importPersonalLog')
    if (ls) {
      ls = JSON.parse(ls)
      const idx = ls.findIndex(employee => employee.uuid === uuid)
      const idxShownElements = this.shownWarningElements.findIndex(employee => employee.uuid === uuid)
      ls.splice(idx, 1)
      this.shownWarningElements.splice(idxShownElements, 1)

      if (ls.length > 0) {
        localStorage.setItem('importPersonalLog', JSON.stringify(ls))
      } else {
        this.clearLocalLogImport()
      }
    }
  }

  clearLocalLogImport() {
    const ls = localStorage.getItem('importPersonalLog')
    if (ls) {
      localStorage.removeItem('importPersonalLog')
    }
    this.shownWarningElements = []
  }

  check_fullNameMode() {
    if (this.fullNameMode === 2) {
      this.props_.forEach(prop => {
        if (prop.name === 'surname' || prop.name === 'name' || prop.name === 'second_name') {
          prop.mapping = -1
        }
      })
    }
  }

  parseFullName(fullName, dataName) {
    const resObj = {}
    fullName = fullName.split(' ')

    resObj.warning = (fullName.length <= 2 || fullName.length > 3)
    resObj.val = ''

    switch (dataName) {
      case 'surname': resObj.val = this.fullNameMask === 1 ? fullName[0] || 'Б.Ф.' : fullName.pop()
        break
      case 'name': if (fullName.length >= 3) {
        resObj.val = this.fullNameMask === 1 ? fullName.slice(1, fullName.length - 1).join(' ') : fullName.slice(0, fullName.length - 2).join(' ')
      } else {
        if (this.fullNameMask === 1) { fullName.splice(0, 1) } else { fullName.splice(-1, 1) }
        resObj.val = fullName.length > 0 ? fullName.join(' ') : 'Б.И.'
      }
        break

      case 'second_name': if (fullName.length >= 3) {
        resObj.val = this.fullNameMask === 1 ? fullName.pop() : fullName.slice(fullName.length - 2, fullName.length - 1).join(' ')
      } else {
        resObj.val = 'Б.О.'
      }
        break
      default: break
    }
    return resObj
  }

  checkEmployeeExistence(uuid) {
    const logDialog = this.logDialogState_
    logDialog.isActive = false
    logDialog.showSpinner = true
    this.createLogDialog(this.modifiedEmployee_.instance, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/visitor/${uuid}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          logDialog.isExist = true
          logDialog.showSpinner = false
          logDialog.isActive = true
          this.createLogDialog(this.modifiedEmployee_.instance, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)
          resolve()
        })
        .catch(err => {
          logDialog.isExist = false
          if (err.status === 404 || err.status === 400) {
            logDialog.showSpinner = false
            logDialog.isActive = true
            this.createLogDialog(this.modifiedEmployee_.instance, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)
            reject(err)
          } else {
            this.log_.addError(err.message || err, `Ошибка ${err.status || null} при проверки сотрудника ${uuid} на существование`)
            logDialog.showSpinner = false
            logDialog.isActive = true
            reject(err)
          }
        })
    })
  }

  async importEmployee(employee) {
    try {
      await employee.create()
      this.log_.addMessage(`${employee.full_name} (${employee.uuid})`, 'Новый посетитель импортирован')
      return true
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) {
          await employee.save()

          if (!this.stop_) {
            ++this.importState_.replaced
            this.log_.addMessage(`${employee.full_name} (${employee.uuid})`, 'Посетитель импортирован с заменой')
          }

          return true
        }
        if (!this.stop_) { this.log_.addMessage(`${employee.full_name} (${employee.uuid}) уже существует`, 'Посетитель не импортирован') }
        return false
      }
      if (!this.stop_) { this.log_.addError(`${employee.full_name} (${employee.uuid}). ${err.message || err}`, 'Посетитель не импортирован') }
      throw err
    }
  }

  async onImport() {
    if (!this.validateDefaultParams()) { return }
    const state = this.importState_

    this.status_.clear()

    this.showWarningLog = false

    this.importing_ = true
    this.pause_ = false
    this.stop_ = false
    this.photoAccordance_ = {}
    const photoCanvas = document.getElementById('photo_canvas')

    try {
      if (this.format_ === 'JSON') {
        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if (this.stop_ || this.pause_) { return }
          let fileName = ''
          if (Object.keys(this.importData_[state.iteration]).includes('image_file')) {
            fileName = this.importData_[state.iteration].image_file || ''
            delete this.importData_[state.iteration].image_file
          }
          const employee = new VisitorModel(this.importData_[state.iteration])
          // Handle dynamic props
          for (const prop of this.props_) {
            if (!employee.hasProperty(prop.name)) {
              employee.setProperty(prop.name, prop.import_default)
            } else {
              let value
              switch (prop.type) {
                case 'directory_entry':
                  value = await this.handleDictProp(prop, employee.getProperty(prop.name))
                  employee.setProperty(prop.name, value)
                  break
                case 'integer':
                  if (!Number.isInteger(employee.getProperty(prop.name))) { employee.setProperty(prop.import_default) }
                  break
                default: break
              }

              if (prop.required && employee.getProperty(prop.name) === '') {
                employee.setProperty(prop.name, prop.import_default)
              }
            }
          }
          // Access profile
          employee.access_profile = await this.handleAccessProfile(employee.access_profile)

          // Personal access point not state.imported
          employee.access_point = ''

          if (this.generateIdentifiers) {
            const code = await this.handleCode()
            employee.setProperty('code', code)
            employee.setProperty('identifier_format', this.defaultFormat_)
          }

          if (await this.importEmployee(employee) && !this.stop_) {
            ++state.imported
          }
          // Photo
          if (fileName.length) {
            if (this.photoFiles_.length) {
              const file = this.photoFiles_.find(item => item.name === fileName)
              if (file) { await this.importImage(employee.uuid, file, photoCanvas) }
            }
          }
          if (!this.stop_) { this.progress_ = Math.round((state.iteration * 100) / this.importData_.length) || 1 }
        }

        this.progress_ = 100

        if (!this.stop_ && !this.pause_) {
          this.progress_ = 100
        }

        // return
        // JSON
      } else {
        // Invalid UUID configuration
        if (!this.generateUuid_ && this.uuidMapping_ === -1) {
          this.log_.addError('Нельзя импортировать сотрудников без генерации UUID и без указания колонки UUID', 'Ошибка конфигурации')
          return
        }

        // CSV
        this.check_fullNameMode()

        if (!this.progress_) state.iteration = this.skipHeader_ ? 1 : 0

        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if (this.stop_ || this.pause_) { return }

          const employee = this.modifiedEmployee_.instance ? this.modifiedEmployee_.instance : new VisitorModel()
          const params = this.importData_[state.iteration]
          this.fullNameParse_Warning = false

          // UUID
          employee.uuid = this.generateUuid_ ? genUuid() : params[this.uuidMapping_]

          // Access point
          employee.access_point = this.accessPointMapping_ > -1 && params[this.accessPointMapping_] ? params[this.accessPointMapping_] : ''

          let parseNameResult
          // Dynamic props
          for (const prop of this.props_) {
            let value = params[prop.mapping]

            if (prop.mapping > -1) {
              switch (prop.type) {
                case 'directory_entry': value = await this.handleDictProp(prop, value); break
                case 'integer':
                  value = Number.parseInt(value, 10)
                  if (value === null || Number.isNaN(value)) { value = '' }
                  break
                default: break
              }

              if (value === '') { value = prop.import_default }

              if (value && prop.name === 'comment') {
                value = value.replaceAll('λ', '\n')
              }

              employee.setProperty(prop.name, value)
            } else if (
              (prop.name === 'surname' || prop.name === 'name' || prop.name === 'second_name')
              && prop.mapping === -1 && this.fullNameMode === 2
            ) {
              parseNameResult = this.parseFullName(params[this.fullNameMapping_] || '', prop.name)
              value = parseNameResult.val

              if (!this.fullNameParse_Warning) this.fullNameParse_Warning = parseNameResult.warning

              if (value === '') { value = prop.import_default }
              employee.setProperty(prop.name, value)
            } else { employee.setProperty(prop.name, prop.import_default) }
          }

          // Add warning log message
          if (parseNameResult?.warning) {
            const i = state.iteration
            this.log_.addWarning(`Строка ${i + 1} ${params[this.fullNameMapping_]}`, 'Имя не по формату', {
              // eslint-disable-next-line no-loop-func
              onclick: (_e, rowNum, msgNum) => this.createLogDialog(employee, i, rowNum, msgNum)
            })
            if (this.log_.isExceptionPaused) {
              this.logDialogState_.isActive = true
              this.createLogDialog(employee)
              --state.iteration
              continue
            }
          }

          // Access profile
          employee.access_profile = await this.handleAccessProfile(this.profileMapping_ > -1 ? params[this.profileMapping_] : '')

          // Cards
          // if (this.cardsMapping_ > -1 && params[this.cardsMapping_]) {
          //   params[this.cardsMapping_].split(',').forEach(cardCode => { employee.addCard(cardCode) })
          // }
          // await this.handleCards(employee)

          if (this.generateIdentifiers) {
            const code = await this.handleCode()
            employee.setProperty('code', code)
            employee.setProperty('identifier_format', this.defaultFormat_)
          }

          // Check for duplicates
          if (this.checkSn_ || this.dupProp_) {
            const dupUuid = await this.findDuplicate(employee)
            if (dupUuid) { employee.uuid = dupUuid }
          }

          // Pin
          // if (this.pinMapping_ > -1) {
          //   const newPin = params[this.pinMapping_]
          //   if (newPin) {
          //     if (newPin.length >= 4 && newPin.length <= 8) {
          //       employee.pin = newPin
          //     } else {
          //       employee.data_.error = 'pin'
          //       this.saveLocalLogImport(employee.data_)
          //     }
          //   }
          // }

          if (this.carNumberMapping_ > -1) {
            const newCarNumber = params[this.carNumberMapping_]
            if (newCarNumber) { employee.car_number = newCarNumber }
          }

          if (this.skipIteration_) {
            this.skipIteration_ = false
            continue
          }

          if (await this.importEmployee(employee) && !this.stop_) {
            ++state.imported
          }

          // Photo
          if (this.imageMapping_ > -1 && params[this.imageMapping_]) {
            const name = params[this.imageMapping_].replace(/^.*[\\/]/, '')
            if (this.photoFiles_.length) {
              const file = this.photoFiles_.find(item => item.name === name)
              if (file) { await this.importImage(employee.uuid, file, photoCanvas) }
            }
          }

          if (this.fullNameParse_Warning) {
            employee.data_.error = 'fullname'
            this.saveLocalLogImport(employee.data_)
          }

          if (this.modifiedEmployee_.instance) {
            this.modifiedEmployee_ = { instance: null, model: null }
          }

          if (!this.stop_) { this.progress_ = Math.round((state.iteration * 100) / this.importData_.length) || 1 }
        } // for staff
      }
    } catch (err) {
      const count = state.iteration + 1
      this.log_.addError(`Строка ${count} ${err.message || err}`, 'Ошибка импорта')
    }

    if (!this.stop_ && !this.pause_) {
      this.progress_ = 100
      this.log_.addSuccess(`Успешно импортировано сотрудников: ${state.imported}, из них заменено: ${state.replaced}`)
    }

    if (!this.pause_) { this.importing_ = false }

    m.redraw()
  }

  async handleDictProp(prop, value) {
    if (value === '' || value === null || value === undefined) { return prop.import_default }

    const dir = this.dirs_.find(item => item.name === prop.value_directory)
    if (!dir) { return prop.import_default }

    // Have value in dictionary
    if (dir.values.find(item => item === value)) {
      return value
    }

    // Append value to dictionary
    if (this.appendDicts_) {
      if (dir.value_type === 'integer') {
        value = Number.parseInt(value, 10)
        if (value === null || Number.isNaN(value)) { return prop.import_default }
      }
      dir.values.push(value)
      await dir.save()
      return value
    }

    return prop.import_default
  }

  async handleAccessProfile(name) {
    if (!name) { return this.defaultProfile_ ? this.defaultProfile_.uuid : '' }

    let profile = this.profiles_.find(item => item.name === name)
    if (profile) { return profile.uuid }

    if (this.createProfiles_) {
      profile = new AccessProfileModel()
      profile.name = name
      await profile.create()
      this.profiles_.push(profile)
      return profile.uuid
    }

    return this.defaultProfile_ ? this.defaultProfile_.uuid : ''
  }

  // Generate new identifiers for imported visitors
  async handleCode() {
    const codeNumber = (await IdentifierModel.generateCode(this.defaultFormat_)).toString()
    const code = new IdentifierModel({
      code: codeNumber.toString(),
      format: this.defaultFormat_,
      privilege: this.defaultPrivilege_,
      disposable: this.defaultDisposable_,
      comment: `Создана при импорте посетителей ${DateTime.local().toFormat('dd.MM.yyyy в HH:mm')}`,
      expire_from: this.defaultActiveFrom_,
      expire_to: this.defaultActiveTo_
    })
    await code.create()

    return codeNumber
  }

  async findDuplicate(employee) {
    const params = this.checkSn_ ? {
      surname: capFirst(employee.surname),
      name: capFirst(employee.name)
    } : {}
    if (this.dupProp_) {
      params.filter = { staff_property_name: this.dupProp_.name, staff_property_value: employee.getProperty(this.dupProp_.name) }
    }
    const search = await VisitorModel.multiSearch(params)
    if (!search.visitors.length) { return '' }

    let dup = search.visitors
    if (this.checkSn_) {
      dup = dup.filter(item => item.full_name === employee.full_name)
    }
    if (this.dupProp_) {
      dup = dup.filter(item => item.getProperty(this.dupProp_.name) === employee.getProperty(this.dupProp_.name))
    }
    if (!dup.length) { return '' }
    if (dup.length > 1) {
      throw new Error(`Найдено больше одного дубликата для персоны "${employee.full_name}"`)
    }

    return dup[0].uuid
  }

  async importImage(uuid, file, canvas) {
    const photo = await new Promise((resolve, reject) => {
      const reader = new FileReader()

      reader.onload = () => {
        const image = new Image()
        image.onload = () => {
          let raw = ''
          const ctx = canvas.getContext('2d')
          drawImageProp(ctx, image)
          raw = canvas.toDataURL('image/jpeg', 0.7)
          resolve(new ImageModel({ uuid, image_data: raw }))
        }
        image.onerror = err => reject(new Error(`Ошибка при обработке фото ${file.name}: ${err.type}`))
        image.src = reader.result
      }
      reader.onerror = err => reject(new Error(`Ошибка при загрузке фото ${file.name}: ${err.type}`))

      reader.readAsDataURL(file)
    }) // promise

    try {
      await photo.create()
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) { await photo.save() }
      } else { throw err }
    }
  }

  createPropInput(prop) {
    if (prop.type === 'directory_entry') {
      let dir = this.dirs_.find(item => item.name === prop.value_directory)
      if (!dir) { dir = { values: [] } }
      return m('.input-group.mb-1', { key: prop.id }, [
        m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
        m(DropdownInput, {
          input_id: prop.id,
          disabled: this.importing_,
          values: dir.values,
          required: prop.required,
          current_value: prop.import_default,
          on_input_cb: value => { prop.import_default = value }
        })
      ])
    }

    return m('.input-group.mb-1', { key: prop.id }, [
      m('.input-group-prepend', m('span.input-group-text', { for: prop.id }, prop.required ? m('span.text', `${prop.display_name} `, m('sup', m('i.fa.fa-asterisk.text-danger'))) : prop.display_name)),
      m(`input.form-control#input_${prop.id}`, {
        type: 'text',
        required: prop.required,
        value: prop.import_default,
        disabled: this.importing_,
        placeholder: prop.required ? 'Обязательно для заполнения' : 'Необязательно для заполнения',
        oninput: event => {
          if (event.target.value === '') {
            prop.import_default = ''
          } else {
            prop.import_default = event.target.value
          }
          event.target.classList.remove('is-invalid')
        }
      }),
      prop.type === 'integer'
        ? m('.invalid-feedback', 'Введите число')
        : m('.invalid-feedback', `Необходимо заполнить поле "${prop.display_name}"`)
    ])
  }

  createNewIdentifiersConfig() {
    return m('', [
      m('.custom-control.custom-checkbox.mt-2', [
        m('input.custom-control-input', {
          type: 'checkbox',
          checked: this.generateIdentifiers
        }),
        m('label.custom-control-label', {
          disabled: this.importing_,
          onclick: () => {
            this.generateIdentifiers = !this.generateIdentifiers
          }
        }, 'Генерировать идентификаторы')
      ]),

      this.generateIdentifiers
      && m('.mt-2', [
        m('h5.card-title.mt-2', 'Сгенерировать новые идентификаторы'),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Уровень привилегий')),
          m('input.form-control#default_privilege', {
            type: 'text',
            value: this.defaultPrivilege_,
            oninput: event => {
              this.defaultPrivilege_ = event.target.value
              const value = Number.parseInt(this.defaultPrivilege_, 10)
              if (Number.isNaN(value)) {
                event.target.classList.add('is-invalid')
              } else {
                this.defaultPrivilege_ = value
                this.manualCard_.privilege = value
                event.target.classList.remove('is-invalid')
              }
            }
          })
        ]),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Формат')),
          m('select.custom-select#identifier_format', {
            value: this.defaultFormat_,
            oninput: m.withAttr('value', value => {
              this.defaultFormat_ = value
              this.manualCard_.format = this.defaultFormat_
            })
          }, [
            m('option', { value: 'qr' }, 'QR-код'),
            m('option', { value: 'barcode' }, 'Штрихкод'),
          ])
        ]),
        m('.input-group.mb-1', [
          m('.input-group-prepend', m('span.input-group-text', 'Тип идентификатора')),
          m('select.custom-select#card_disposable_default', {
            value: this.defaultDisposable_,
            oninput: m.withAttr('value', value => {
              this.defaultDisposable_ = value === 'true'
              this.manualCard_.disposable_ = this.defaultDisposable_
            })
          }, [
            m('option', { value: 'false', selected: this.defaultDisposable_ }, 'Многоразовый'),
            m('option', { value: 'true', selected: this.defaultDisposable_ }, 'Разовый')
          ])
        ]),
        m('.input-group.mb-1', [
          // From
          m('.input-group-prepend', m('span.input-group-text', 'Действует с')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(this.defaultActiveFrom_),
            on_change: dt => {
              this.defaultActiveFrom_ = dt.startOf('day').toMillis()
              this.manualCard_.active_from = this.defaultActiveFrom_
            },
            mode: 'date'
          })
        ]),
        m('.input-group.mb-1', [
          // To
          m('.input-group-prepend', m('span.input-group-text', 'По')),
          m(DateTimeInput, {
            date_time: DateTime.fromMillis(this.defaultActiveTo_),
            on_change: dt => {
              this.defaultActiveTo_ = dt.endOf('day').toMillis()
              this.manualCard_.active_to = this.defaultActiveTo_
            },
            mode: 'date',
            min_date_time: this.defaultActiveFrom_,
            max_date_time: this.defaultActiveTo_
          })
        ]),

        // Comment
        m('.input-group.mb-2', [
          m('.input-group-prepend', m('span.input-group-text', 'Описание')),
          m('input.form-control#card_comment_default', {
            type: 'text',
            value: this.defaultComment_,
            oninput: m.withAttr('value', value => {
              this.defaultComment_ = value
              this.manualCard_.comment = value
            })
          })
        ]),

        m('label.checklist-item.d-flex.p-1', [
          m('.checkbox-wrapper.p-1', m('input', {
            type: 'checkbox',
            value: this.defaultNoExpireDelete_,
            checked: this.defaultNoExpireDelete_,
            onchange: (e) => {
              this.defaultNoExpireDelete_ = e.target.checked
              this.manualCard_.no_expire_delete = this.defaultNoExpireDelete_
            },
          })),
          m('.text-wrapper.p-1', {
          }, 'Не удалять по истечению срока')
        ]),
      ])
    ])
  }

  createNewValuesConfig() {
    return m('', [
      // Handle unknown values
      m('h5.card-title', 'Обработка новых значений'),

      // Directories
      // m('.input-group.mt-2', [
      //   m('.input-group-prepend', m('span.input-group-text', 'Справочники')),
      //   m('select.custom-select', {
      //     disabled: this.importing_,
      //     value: this.appendDicts_,
      //     oninput: m.withAttr('value', value => { this.appendDicts_ = value === 'true' })
      //   }, [
      //     m('option', { value: true, selected: this.appendDicts_ }, 'Добавлять новые значения'),
      //     m('option', { value: false, selected: !this.appendDicts_ }, 'Заменять значениями по-умолчанию')
      //   ])
      // ]),

      // Access profiles
      m('.input-group.mt-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Профили доступа')),
        m('select.custom-select', {
          value: this.createProfiles_,
          disabled: this.importing_,
          oninput: m.withAttr('value', value => { this.createProfiles_ = value === 'true' })
        }, [
          m('option', { value: false, selected: !this.createProfiles_ }, 'Заменять значением по-умолчанию'),
          m('option', { value: true, selected: this.createProfiles_ }, 'Создавать новые профили')
        ])
      ]),

      // // Cards
      // m('.input-group.mt-1', [
      //   m('.input-group-prepend', m('span.input-group-text', 'Карты')),
      //   m('select.custom-select', {
      //     value: this.createCards_,
      //     disabled: this.importing_,
      //     oninput: m.withAttr('value', value => { this.createCards_ = value === 'true' })
      //   }, [
      //     m('option', { value: false, selected: !this.createCards_ }, 'Игнорировать'),
      //     m('option', { value: true, selected: this.createCards_ }, 'Добавлять новые карты в систему')
      //   ])
      // ]),
      // this.format_ === 'JSON' && m('.custom-file.mt-1', [
      //   m('input.custom-file-input#image_files_input', {
      //     type: 'file',
      //     multiple: true,
      //     onchange: m.withAttr('files', files => {
      //       this.photoFiles_ = []
      //       for (let i = 0; i < files.length; ++i) {
      //         this.photoFiles_.push(files[i])
      //       }
      //     })
      //   }),
      //   m('label.custom-file-label', { for: 'image_files_input', 'data-browse': 'Выбрать файлы для импорта фото' }, `Использовать файлы для фото (${this.photoFiles_.length} шт.)`)
      // ])
    ])
  }

  createDefaultValuesConfig() {
    return [
      // Default parameters values
      m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),
      this.props_.map(prop => (prop.default ? null : this.createPropInput(prop))),
      // Access profile
      m('.input-group.mb-4', [
        m('.input-group-prepend', m('span.input-group-text', 'Профиль доступа')),
        m('select.custom-select', {
          value: this.defaultProfile_ ? this.defaultProfile_.uuid : '',
          oninput: m.withAttr('value', value => { this.defaultProfile_ = this.profiles_.find(profile => profile.uuid === value) || null })
        }, [
          m('option', { value: '', selected: !this.defaultProfile_ }),
          this.profiles_.map(profile => m('option', { value: profile.uuid, selected: this.defaultProfile_ === profile, key: profile.uuid }, profile.name))
        ])
      ])
    ]
  }

  createAccordanceConfig() {
    return m('', [
      // Parameters accordance
      m('h5.card-title', 'Соответствие параметров'),

      // UUID
      m('.input-group.mb-1', [
        m('.input-group-prepend', [
          m('span.input-group-text', 'UUID', m('sup', m('i.fa.fa-asterisk.ml-1.text-danger'))),
          m('span.input-group-text', [
            m('.custom-control.custom-checkbox', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.generateUuid_
              }),
              m('label.custom-control-label', {
                disabled: this.importing_,
                onclick: () => {
                  this.generateUuid_ = !this.generateUuid_
                  if (this.generateUuid_) { this.uuidMapping_ = -1 }
                }
              }, 'Генерировать автоматически')
            ])
          ])
        ]),
        m('select.custom-select', {
          value: this.uuidMapping_,
          disabled: this.generateUuid_ || this.loading_ || this.importing_,
          class: this.uuidMapping_ === -1 && !this.generateUuid_ ? 'is-invalid' : '',
          oninput: event => { this.uuidMapping_ = Number.parseInt(event.target.value, 10) }
        }, [
          m('option', { value: -1, selected: this.uuidMapping_ === -1 }),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.uuidMapping_ === idx }, `${col} (поле ${idx + 1})`))
        ])
      ]),

      m('.input-group.mb-1', m('.switch-field.w-100', [
        m('.switch', [
          m('input', {
            type: 'radio',
            id: 'radio-manual',
            checked: this.fullNameMode === 1,
            disabled: this.loading_ || this.importing_,
            onchange: event => {
              if (event.target.checked) {
                this.fullNameMode = 1
              }
              m.redraw()
            }
          }),
          m('label', { for: 'radio-manual' }, 'ФИО в раздельных полях')
        ]),
        m('.switch', [
          m('input', {
            type: 'radio',
            id: 'radio-auto',
            checked: this.fullNameMode === 2,
            disabled: this.loading_ || this.importing_,
            onchange: event => {
              if (event.target.checked) {
                this.fullNameMode = 2
              }
              m.redraw()
            }
          }),
          m('label', { for: 'radio-auto' }, 'ФИО в одном поле')
        ])
      ])),

      // Name
      m('.input-group.mb-1', { style: this.fullNameMode !== 2 ? 'display: none' : '' }, [
        m('.input-group-prepend', m('span.input-group-text', [
          'Шаблон ФИО',
          m('sup', m('i.fa.fa-asterisk.ml-1.text-danger'))
        ])),
        m('select.custom-select', {
          disabled: this.loading_ || this.importing_,
          oninput: m.withAttr('value', value => { this.fullNameMask = Number.parseInt(value, 10) })
        }, [
          m('option', { value: 1 }, 'Фамилия Имя Отчество'),
          m('option', { value: 2 }, 'Имя Отчество Фамилия')
        ])
      ]),
      m('.input-group.mb-1', { style: this.fullNameMode !== 2 ? 'display: none' : '' }, [
        m('.input-group-prepend', m('span.input-group-text', [
          'ФИО',
          m('sup', m('i.fa.fa-asterisk.ml-1.text-danger'))
        ])),
        m('select.custom-select', {
          disabled: this.loading_ || this.importing_,
          oninput: m.withAttr('value', value => { this.fullNameMapping_ = Number.parseInt(value, 10) })
        }, [
          m('option', { value: -1, selected: this.fullNameMapping_ === -1 }, ''),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.fullNameMapping_ === idx }, `${col} (поле ${idx + 1})`))
        ])
      ]),

      // Staff properties
      this.props_.map(prop => m('.input-group.mb-1', { style: (this.fullNameMode !== 1 && (prop.name === 'surname' || prop.name === 'name' || prop.name === 'second_name')) ? 'display: none' : '', key: prop.name }, [
        m('.input-group-prepend', m('span.input-group-text', [
          prop.display_name,
          prop.required ? m('sup', m('i.fa.fa-asterisk.ml-1.text-danger')) : null
        ])),
        m('select.custom-select', {
          value: prop.mapping,
          disabled: this.loading_ || this.importing_,
          oninput: m.withAttr('value', value => { prop.mapping = Number.parseInt(value, 10) })
        }, [
          m('option', { value: -1, selected: prop.mapping === -1 }),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: prop.mapping === idx }, `${col} (поле ${idx + 1})`))
        ])
      ])),

      // Access profile
      m('.input-group.mb-1', [
        m('.input-group-prepend', m('span.input-group-text', 'Профиль доступа')),
        m('select.custom-select', {
          value: this.profileMapping_,
          disabled: this.loading_ || this.importing_,
          oninput: event => { this.profileMapping_ = Number.parseInt(event.target.value, 10) }
        }, [
          m('option', { value: -1, selected: this.profileMapping_ === -1 }),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.profileMapping_ === idx }, `${col} (поле ${idx + 1})`))
        ])
      ]),

      // Cards
      // m('.mb-1', m(DoubleSelectInput, {
      //   name: 'Карты',
      //   firstSelect: {
      //     model: this,
      //     model_prop: 'cardsMapping_',
      //     options: [{ name: '', value: -1 }, ...this.importCols_.map((col, i) => ({ name: `${col} (поле ${i + 1})`, value: i }))],
      //     value_type: 'integer',
      //     disabled: this.loading_ || this.importing_
      //   },
      //   secondSelect: {
      //     model: this,
      //     model_prop: 'cardCodeFormat_',
      //     hidden: this.cardsMapping_ === -1,
      //     options: [
      //       { name: 'Десятеричный формат', value: '10' },
      //       { name: 'Шестнадцатеричный формат', value: '16' },
      //       { name: 'Формат Perco', value: 'perco' },
      //     ],
      //     disabled: this.loading_ || this.importing_
      //   }
      // })),

      // Car number
      // m('.input-group.mb-1', [
      //   m('.input-group-prepend', m('span.input-group-text', 'Номер автомобиля')),
      //   m('select.custom-select', {
      //     value: this.carNumberMapping_,
      //     disabled: this.loading_ || this.importing_,
      //     oninput: event => { this.carNumberMapping_ = Number.parseInt(event.target.value, 10) }
      //   }, [
      //     m('option', { value: -1, selected: this.carNumberMapping_ === -1 }),
      //     this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.carNumberMapping_ === idx }, `${col} (поле ${idx + 1})`))
      //   ])
      // ]),

      // // Access point
      // m('.input-group.mb-1', [
      //   m('.input-group-prepend', m('span.input-group-text', 'Личная точка прохода')),
      //   m('select.custom-select', {
      //     value: this.accessPointMapping_,
      //     disabled: this.loading_ || this.importing_,
      //     oninput: event => { this.accessPointMapping_ = Number.parseInt(event.target.value, 10) }
      //   }, [
      //     m('option', { value: -1, selected: this.accessPointMapping_ === -1 }),
      //     this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.accessPointMapping_ === idx }, `${col} (поле ${idx + 1})`))
      //   ])
      // ]),

      // Photo
      m('.input-group', [
        m('.input-group-prepend', m('span.input-group-text', 'Путь к файлу с фото посетителя')),
        m('select.custom-select', {
          value: this.imageMapping_,
          disabled: this.loading_ || this.importing_,
          oninput: event => { this.imageMapping_ = Number.parseInt(event.target.value, 10) }
        }, [
          m('option', { value: -1, selected: this.imageMapping_ === -1 }),
          this.importCols_.map((col, idx) => m('option', { value: idx, selected: this.imageMapping_ === idx }, `${col} (поле ${idx + 1})`))
        ])
      ]),

      this.imageMapping_ > -1
        ? m('.custom-file.mt-1', [
          m('input.custom-file-input#image_files_input', {
            type: 'file',
            multiple: true,
            onchange: m.withAttr('files', files => {
              this.photoFiles_ = []
              for (let i = 0; i < files.length; ++i) {
                this.photoFiles_.push(files[i])
              }
            })
          }),
          m('label.custom-file-label', { for: 'image_files_input', 'data-browse': 'Выбрать файлы для импорта фото' }, `Использовать файлы для фото (${this.photoFiles_.length} шт.)`)
        ])
        : null,

      // Duplicates
      m('h5.card-title.mt-4', 'Анализ дубликатов'),
      m('.form-inline', [
        // By UUID
        m('.custom-control.custom-checkbox.mb-1.mr-2', { disabled: this.importing_ }, [
          m('input.custom-control-input', { type: 'checkbox', disabled: true, checked: true }),
          m('label.custom-control-label', 'По UUID')
        ]),
        // Surname and name
        m('.custom-control.custom-checkbox.mb-1', { disabled: this.importing_ }, [
          m('input.custom-control-input', { type: 'checkbox', checked: this.checkSn_ }),
          m('label.custom-control-label', { onclick: () => { this.checkSn_ = !this.checkSn_ } }, 'По ФИО')
        ])
      ]),

      // Property
      m('select.custom-select', {
        disabled: this.importing_,
        style: { width: 'auto' },
        value: this.dupProp_ ? this.dupProp_.name : '',
        oninput: m.withAttr('value', value => {
          if (!value) { this.dupProp_ = null } else { this.dupProp_ = this.props_.find(prop => prop.name === value) }
        })
      }, [
        m('option', { value: '', selected: this.dupProp_ === null }),
        this.props_.map(prop => {
          if (prop.default) { return null }
          return m('option', { key: prop.name, selected: this.dupProp_ === prop, value: prop.name }, `По параметру "${prop.display_name}"`)
        })
      ])
    ])
  }

  async startImport() {
    if (this.pause_) {
      this.onImport()
    } else if (localStorage.getItem('importPersonalLog')) {
      this.createWarningDialog()
    } else {
      this.onImport()
    }
  }

  createProcessPanel_() {
    return m(
      ProcessPanel,
      {
        name: 'Импортировать',
        progress: this.progress_,
        disabled: !this.importData_.length,
        isStarted: this.importing_,
        isPaused: this.pause_,
        isStopped: this.stop_,
        startCb: () => this.startImport(),
        pauseCb: () => this.onPause_(),
        stopCb: () => this.onStop_(),
        children: [
          m('.form-inline', [
            // checkbox skip header
            this.format_ === 'CSV'
              ? m('.custom-control.custom-checkbox.mr-2', [
                m('input.custom-control-input', {
                  id: 'checkSkipHeaderCard',
                  type: 'checkbox',
                  onclick: () => { if (!this.importing_) this.skipHeader_ = !this.skipHeader_ },
                  checked: this.skipHeader_,
                  disabled: this.importing_
                }),
                m('label.custom-control-label', {
                  for: 'checkSkipHeaderCard'
                }, 'Пропустить заголовок')
              ])
              : null,

            // checkbox replace
            m('.custom-control.custom-checkbox.mr-2', [
              m('input.custom-control-input', {
                id: 'checkReplaceCard',
                type: 'checkbox',
                onclick: () => { if (!this.importing_) this.replacePresent_ = !this.replacePresent_ },
                checked: this.replacePresent_,
                disabled: this.importing_
              }),
              m('label.custom-control-label', {
                for: 'checkReplaceCard'
              }, 'Заменять существующие')
            ]),

            // checkbox exception pause
            m('.custom-control.custom-checkbox.mr-2', [
              m('input.custom-control-input', {
                id: 'logExceptionPauseCheck',
                type: 'checkbox',
                onclick: () => { this.log_.isExceptionPaused = !this.log_.isExceptionPaused },
                checked: this.log_.isExceptionPaused,
              }),
              m('label.custom-control-label', {
                for: 'logExceptionPauseCheck'
              }, 'Останавливаться на исключениях')
            ]),
          ])
        ]
      },
    )
  }

  createWarningDialog() {
    const logDialog = this.logDialogState_
    const confirmCb = async () => {
      logDialog.isExist = false
      logDialog.body = null
      localStorage.removeItem('importPersonalLog')
      this.onImport()
    }
    const cancelCb = () => {
      logDialog.isExist = false
      logDialog.body = null
    }

    logDialog.body = m(CustomDialog, {
      header: 'Необходимо проверить данные',
      showConfirmBtn: false,
      showCancelBtn: false,
      confirmCb,
      cancelCb,
      body: 'После последнего импорта остались данные, которые нужно проверить. При запуске нового импорта, информация о предыдущем будет удалена.',
      footer: [
        m('button.btn.btn-outline-secondary.ml-2', {
          type: 'button',
          onclick: () => cancelCb()
        }, 'Проверить данные'),
        m('button.btn.btn-outline-primary.ml-2', {
          type: 'button',
          onclick: () => confirmCb(),
        }, 'Начать новый импорт'),
      ]
    })
    m.redraw()
  }

  createLogDialog(employee, order, rowNum, msgNum) {
    const state = this.importState_
    const logDialog = this.logDialogState_
    const modified = this.modifiedEmployee_
    let count = state.iteration + 1

    if (order !== undefined) { count = order + 1 }
    logDialog.nums = { order, rowNum, msgNum }

    modified.instance = employee
    modified.model = { uuid: this.modifiedEmployee_.instance?.uuid }
    this.props_.forEach(prop => {
      modified.model[prop.name] = modified.instance.getProperty(prop.name)
    })

    const controls = [
      { class: TextInput, attrs: { model: modified.model, model_prop: 'uuid', name: 'Uuid' } },
      ...this.props_.map(prop => ({ class: TextInput, attrs: { model: modified.model, model_prop: prop.name, name: prop.display_name } })),
    ]

    const confirmCb = async () => {
      if (rowNum !== undefined && msgNum !== undefined) {
        this.log_.replaceMessage(
          rowNum,
          msgNum,
          `строка ${count}, ${logDialog.isExist
            ? `добавлен сотрудник ${employee.full_name} (${employee.uuid}) с заменой`
            : `создан новый сотрудник ${employee.full_name} (${employee.uuid})`}`,
          'Исправлено',
          'success',
          '.text-success'
        )
        if (logDialog.isExist) {
          await modified.instance.save()
        } else {
          await modified.instance.create()
        }
        await modified.instance.save()
        ++state.imported
        if (logDialog.isExist) ++state.replaced
      } else if (this.importing_) {
        if (logDialog.isExist) {
          await modified.instance.save()
        } else {
          await modified.instance.create()
        }
        this.onImport()
      }

      modified.instance = null
      modified.model = null
      // this.modifiedEmployee_ = null
      logDialog.isExist = false
      logDialog.body = null
    }
    const cancelCb = () => {
      logDialog.body = null
      modified.instance = null
      modified.model = null
      if (rowNum === undefined || msgNum === undefined) {
        ++state.iteration
        this.onImport()
      }
      logDialog.isExist = false
      logDialog.body = null
    }
    const skipAllCb = () => { this.log_.isExceptionPaused = false; cancelCb() }

    // дизейблит кнопки если uuid пустой
    if (!this.modifiedEmployee_.model.uuid) logDialog.isActive = false

    let buttonText = m('.spinner-border.spinner-border-sm.mx-4')
    if (!logDialog.showSpinner) {
      buttonText = logDialog.isExist ? 'Заменить' : 'Добавить'
    }

    logDialog.body = m(CustomDialog, {
      header: `Строка ${count}. ${employee.full_name}`,
      showConfirmBtn: false,
      showCancelBtn: false,
      confirmCb,
      cancelCb,
      body: controls.map(control => m('.mb-1', [
        m(control.class, control.attrs, [])
      ])),
      footer: [
        (rowNum === undefined || msgNum === undefined)
          ? m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => skipAllCb() }, 'Пропустить всё')
          : null,
        m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => cancelCb() }, 'Отмена'),
        m('button.btn.btn-outline-primary.ml-2', {
          type: 'button',
          disabled: !logDialog.isActive,
          onclick: () => confirmCb(),
          style: { width: '100px' }
        }, buttonText),
      ]
    })
    m.redraw()
  }

  showWarningLogElements() {
    if (this.shownWarningElements.length === 0) {
      if (JSON.parse(localStorage.getItem('importPersonalLog'))) {
        this.shownWarningElements = JSON.parse(localStorage.getItem('importPersonalLog')).slice(0, LOGGER_PAGE_SIZE)
        this.page++
      }
    }

    return this.shownWarningElements.map((employee) => {
      let string_error, string_btn
      switch (employee.error) {
        case 'pin':
          string_btn = 'прочитано'
          string_error = 'Некорректный пин-код'
          break
        case 'fullname':
          string_btn = 'запись верна'
          string_error = 'Рекомендуем проверить ФИО'
          break
        default: break
      }
      return m('.list-group-item', [
        m('.row', [
          m('a.d-flex.align-items-center.col.list-group-item-action', {
            href: `/#!/employee/${employee.uuid}`
          }, [
            m('span.text-danger.mr-4', string_error),
            m('span', [`ФИО сотрудника: ${employee.surname} ${employee.name} ${employee.second_name}`]),
          ]),
          m('.col-auto.w-auto', m('button.btn-secondary.btn btn-success', {
            style: 'cursor: pointer;',
            onclick: () => {
              this.deleteLocalLogImport(employee.uuid)
            }
          }, string_btn))
        ])
      ])
    })
  }

  addElementsToWarningLog() {
    this.shownWarningElements = JSON.parse(localStorage.getItem('importPersonalLog')).slice(0, LOGGER_PAGE_SIZE * this.page)
    this.page++
  }

  view() {
    return m('staff_import', [
      m('#visitor_import_status'),
      m('nav.navbar.navbar-light.bg-light.mb-4.shadow', { style: 'min-width: 550px' }, [
        m('form.form-inline.mt-2', { onsubmit: event => { event.preventDefault(); this.onUpload() } }, [

          // Select format
          m('select.custom-select.mr-2.mb-2', {
            value: this.format_,
            oninput: m.withAttr('value', value => { this.format_ = value })
          }, [
            m('option', { value: 'CSV', selected: this.format_ === 'CSV' }, 'В формате CSV'),
            m('option', { value: 'JSON', selected: this.format_ === 'JSON' }, 'В формате JSON'),
          ]),

          this.format_ === 'CSV'
            // Choose delimiter
            ? m('select.custom-select.mr-2.mb-2', {
              value: this.delimiter_,
              oninput: m.withAttr('value', value => { this.delimiter_ = value })
            }, [
              m('option', { value: ';', selected: this.delimiter_ === ';' }, 'разделитель ";"'),
              m('option', { value: ',', selected: this.delimiter_ === ',' }, 'разделитель ","'),
              m('option', { value: '\t', selected: this.delimiter_ === '\t' }, 'разделитель табуляция')
            ])
            : null,

          // Choose encoding
          m('select.custom-select.mr-2.mb-2', {
            value: this.encoding_,
            oninput: m.withAttr('value', value => { this.encoding_ = value })
          }, [
            m('option', { value: 'UTF-8', selected: this.encoding_ === 'UTF-8' }, 'кодировка UTF-8'),
            m('option', { value: 'CP1251', selected: this.encoding_ === 'CP1251' }, 'кодировка CP1251')
          ]),

          // Browse file
          m('.input-group.mr-2.mb-2', { style: 'width: 500px' }, [
            m('.custom-file', [
              m('input.custom-file-input#import_file_input', {
                type: 'file',
                accept: this.format_ === 'JSON' ? '.json' : '.csv',
                disabled: this.loading_,
                onchange: m.withAttr('files', files => this.onBrowse_(files))
                // onchange: event => { this.onBrowse_(event.target.files) }
                // onchange: event => { this.file_ = event.target.files.length ? event.target.files[0] : null }
              }),
              m('label.custom-file-label', {
                for: 'import_file_input',
                'data-browse': 'Выбрать файл импорта',
                style: 'justify-content: left'
              }, this.file_ ? this.file_.name : 'Файл импорта не выбран')
            ])
          ]),

          m('button.btn.btn-outline-dark.mb-2', { type: 'submit', disabled: !this.file_ || this.loading_ }, 'Проанализировать данные')
        ]) // form
      ]), // nav

      m('.row', [
        m('.col-xl-6.mb-2', [
          m('.card.shadow', [
            this.format_ === 'CSV'
              ? m('.card-body', [
                this.createDefaultValuesConfig(),
                this.createNewValuesConfig(),
                this.createNewIdentifiersConfig(),
              ])
              : m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
                this.createDefaultValuesConfig(),
                this.createNewValuesConfig(),
                this.createNewIdentifiersConfig(),
                // this.progress_ ? m('.mt-4', this.createProgressBar()) : null,
                // m('.mt-4', this.createImportButton())
              ]),

          ])
        ]),
        this.format_ === 'CSV'
          ? m('.col-xl-6.mb-2', [
            // Parameters card
            m('.card.shadow', [
              m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
                this.createAccordanceConfig(),
              ]) // card-body
            ]) // card
          ])
          : null // col
      ]), // row

      m(LogAccordion, {
        logState: this.log_,
        name: 'Журнал импорта',
        disabled: this.importing_,
        children: [
          // exporter
          this.exceptionRows_.length !== 0 && m('.card.mb-2',
            m(TableExporter, {
              name: 'Экспорт ошибок',
              rows: this.exceptionRows_,
              keys: ['code', 'privilege', 'disposable', 'expire', 'comment', 'ext_privileges'],
              format: this.format_,
              delimiter: this.delimiter_,
              fileName: 'cards_error_export_'
            }))
        ]
      }),

      m('#forScrollToLog'),
      localStorage.getItem('importPersonalLog')
        ? m('#warningLog.row.sticky-bottom sticky-with-border',
          m('.col-12',
            m('.card.shadow',
              m('.card-header.bg-danger.text-white', {
                onclick: () => {
                  if (this.importing_) {
                    return
                  }
                  this.showWarningLog = !this.showWarningLog
                  if (this.showWarningLog) {
                    document.getElementById('warningLogBody').style.display = 'block'
                    document.getElementById('warningLog').style.bottom = `-${JSON.parse(localStorage.getItem('importPersonalLog')).length * 49}px`
                    document.getElementById('forScrollToLog').scrollIntoView({ behavior: 'smooth', block: 'start', inline: 'nearest' })
                    document.getElementById('warningLog').style['z-index'] = '3'
                  } else {
                    document.getElementById('warningLogBody').style.display = 'none'
                    document.getElementById('warningLog').style.bottom = '-1px'
                  }
                }
              },
              m('i.fas.fa-exclamation-circle'),
              m('span', `${[` Необходимо проверить данные (${JSON.parse(localStorage.getItem('importPersonalLog')).length}`]}) сотрудников`),
              this.importing_ ? null : m('i.fa.float-right.py-1', { class: this.showWarningLog ? 'fa-caret-up' : 'fa-caret-down' })),
              m('#warningLogBody.list-group.list-group-flush.list-group-inside-row', {
                style: this.showWarningLog ? 'display: block' : 'display: none'
              }, [
                this.showWarningLog ? this.showWarningLogElements() : null,
                m('.list-group-item.list-group-item-action', { style: 'display: flex;justify-content: space-between;' },
                  m('span', {
                    style: 'cursor: pointer;',
                    onclick: () => {
                      this.addElementsToWarningLog()
                    }
                  },
                  JSON.parse(localStorage.getItem('importPersonalLog')).length <= LOGGER_PAGE_SIZE || this.shownWarningElements.length === JSON.parse(localStorage.getItem('importPersonalLog')).length
                    ? null
                    : 'Показать больше'),
                  m('span', {
                    style: 'cursor: pointer;',
                    onclick: () => {
                      this.clearLocalLogImport()
                    }
                  }, ['Очистить всё']))
              ]))))
        : null,

      // footer
      m('.sticky-bottom.sticky-with-border.mt-2', { style: 'z-index: 1' }, [
        m('.card.shadow', [
          m('form.card-body', [
            this.createProcessPanel_(),
          ])
        ])
      ]),

      this.logDialogState_.body,

      m('canvas#photo_canvas', { width: 320, height: 240, style: 'display: none;' }),

      (this.loading_ || this.importing_) ? m('#confirm_leave', { style: 'display: none' }) : null

    ]) // staff_import
  }
}
