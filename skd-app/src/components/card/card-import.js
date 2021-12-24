import m from 'mithril'
import Papa from 'papaparse'
import { DateTime } from 'luxon'
import BasicComponent from '../common/basic-component'
import Status from '../status'
import CardModel from '../../models/card'
import Log from '../common/log/log'
import LogAccordion from '../common/log/log-accordion/view'
import CustomDialog from '../common/custom-dialog'
import TableExporter from '../common/table-exporter'
import ProcessPanel from '../common/process-panel'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

import TextInput from '../common/controls/text-input'
import NumberInput from '../common/controls/number-input'
import BooleanSelect from '../common/controls/boolean-select'
import ExpireInput from '../common/controls/expire-input'
import SelectInput from '../common/controls/select-input'
import CheckListInput from '../common/controls/checklist-input'
import LinkControl from '../common/controls/link-control'

class CardImport extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'cards_import'
    this.componentPath_ = '/cards/import'

    this.format_ = 'CSV'
    this.file_ = null
    this.loading_ = false
    this.status_ = new Status()
    this.log_ = new Log({
      pauseFunc: () => this.onPause_(),
      isExceptionPaused: false
    })
    this.exceptionRows_ = []
    this.progress_ = 0
    this.importCols_ = []
    this.params_ = []
    this.importData_ = []
    this.delimiter_ = ';'
    this.skipHeader_ = true
    this.replacePresent_ = true
    this.stop_ = false
    this.pause_ = false
    this.importState_ = {
      iteration: 0,
      imported: 0,
      replaced: 0
    }
    this.encoding_ = 'UTF-8'
    this.codeFormat_ = '10'
    this.availableExtPrivileges_ = []
    this.modifiedCard_ = null
    this.oldState_ = {
      format: this.format_,
      modifiedCard: {
        code: null,
        expire: null,
      }
    }
    this.logDialogState_ = {
      body: null,
      isExist: false,
      isActive: false,
      showSpinner: false,
      isReplacing: false,
      nums: {
        order: undefined,
        rowNum: undefined,
        msgNum: undefined
      }
    }
    this.onLeave_ = event => {
      if (this.loading_) {
        const msg = this.localized_.cardImportBreakWarning
        event.preventDefault()
        event.returnValue = msg
        return msg
      }

      return null
    }
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.params_ = {
      code: {
        display_name: this.localized_.cardImportCellCodeLabel,
        mapping: -1
      },
      privilege: {
        display_name: this.localized_.cardPrivilegeInputLabel,
        mapping: -1,
        default: 1
      },
      disposable: {
        display_name: this.localized_.cardDisposableInputLabel,
        mapping: -1,
        default: false
      },
      expire: {
        display_name: this.localized_.cardExpireInputLabel,
        mapping: -1,
        default: DateTime.local().plus({ years: 1 }).endOf('day').toMillis()
      },
      comment: {
        display_name: this.localized_.cardCommentInputLabel,
        mapping: -1,
        default: `${this.localized_.cardImportCommentValue} ${DateTime.local().toFormat('dd.MM.yyyy в HH:mm')}`
      },
      ext_privileges: {
        display_name: this.localized_.cardExtPrivilegesInputLabelLong,
        mapping: -1,
        default: []
      }
    }
  }

  async oncreate(vnode) {
    super.oncreate(vnode)

    this.stop_ = false
    window.addEventListener('beforeunload', this.onLeave_)
    try {
      m.mount(document.getElementById('card_import_status'), this.status_)
      this.availableExtPrivileges_ = await CardModel.getExtPrivileges()
    } catch (err) {
      this.onError(err, this.localized_.cardErrorDataLoad)
    }
  }

  onremove(vnode) {
    super.onremove(vnode)
    this.stop_ = true
    window.removeEventListener('beforeunload', this.onLeave_)
    m.mount(document.getElementById('card_import_status'), null)
  }

  onupdate(vnode) {
    super.onupdate(vnode)

    const modifiedCard = this.modifiedCard_
    const oldState = this.oldState_
    const oldModifiedCard = oldState.modifiedCard
    const logDialog = this.logDialogState_

    // update modal log dialog
    if (modifiedCard) {
      if (modifiedCard.code && (oldModifiedCard.code !== modifiedCard.code)) {
        this.checkCardExistence(modifiedCard.code)
      }
      if (oldModifiedCard.expire !== modifiedCard.expire) {
        this.createLogDialog(modifiedCard, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)
      }
      oldModifiedCard.code = modifiedCard.code
      oldModifiedCard.expire = modifiedCard.expire
    }

    // update header state after format changing
    if (this.format_ !== oldState.format) {
      this.file_ = null
      this.importData_ = []
      this.importCols_ = []
      oldState.format = this.format_
      m.redraw()
    }
  }

  loginRedirect(err) {
    if (err.status === 401) { m.route.set('/login', { redirect: this.componentPath_ }) }
  }

  checkCardExistence(code) {
    const logDialog = this.logDialogState_
    logDialog.isActive = false
    logDialog.showSpinner = true
    this.createLogDialog(this.modifiedCard_, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/cards/${code}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          logDialog.isExist = true
          logDialog.showSpinner = false
          logDialog.isActive = true
          this.createLogDialog(this.modifiedCard_, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)
          resolve()
        })
        .catch(err => {
          logDialog.isExist = false
          if (err.status === 404) {
            logDialog.showSpinner = false
            logDialog.isActive = true
            this.createLogDialog(this.modifiedCard_, logDialog.nums.order, logDialog.nums.rowNum, logDialog.nums.msgNum)
            reject(err)
          } else {
            this.log_.addError(err.message || err, `${this.localized_.cardErrorCheckExist_1} ${err.status || null} ${this.localized_.cardErrorCheckExist_2}`)
            logDialog.showSpinner = false
            logDialog.isActive = true
            reject(err)
          }
        })
    })
  }

  onStop_() {
    this.progress_ = 0
    this.loading_ = false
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

  onBrowse(files) {
    this.onStop_()
    this.importData_ = []
    this.importCols_ = []
    this.file_ = files.length ? files[0] : null
  }

  async onUpload() {
    if (!this.file_) { return }
    if (this.progress_) this.onStop_()

    this.log_.clear()
    this.loading_ = true
    try {
      const data = await this.readImportFile()

      if (this.format_ === 'JSON') {
        this.importData_ = JSON.parse(data)
      } else {
        this.importData_ = Papa.parse(data, { delimeter: this.delimiter_, skipEmptyLines: true }).data
        this.importCols_ = this.importData_[0]
        const paramsKeys = Object.keys(this.params_)
        for (let i = 0; i < this.importCols_.length && i < paramsKeys.length; ++i) {
          this.params_[paramsKeys[i]].mapping = i
        }
      }
    } catch (err) {
      this.onError(err, this.localized_.cardErrorImportFile)
    }

    this.loading_ = false
    m.redraw()
  }

  async onImport() {
    // Validate default parameters TODO может оформить в ошибку log или status
    if (Number.isNaN(parseInt(this.params_.privilege.default, 10))) { return }
    const state = this.importState_
    this.status_.clear()
    this.loading_ = true
    this.pause_ = false
    this.stop_ = false

    try {
      if (this.format_ === 'JSON') {
        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if (this.pause_) break
          const data = this.importData_[state.iteration]
          const card = this.modifiedCard_ ? this.modifiedCard_ : new CardModel()

          if (!this.modifiedCard_) {
            for (const key in this.params_) {
              card[key] = this.getValidParam(key, data[key])
            }
          }

          if (this.isException(card)) continue

          if (!await this.updateImportState(card)) break
        }
      } else {
        if (!this.progress_) state.iteration = this.skipHeader_ ? 1 : 0

        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if (this.pause_) break
          const data = this.importData_[state.iteration]
          const card = this.modifiedCard_ ? this.modifiedCard_ : new CardModel()

          if (!this.modifiedCard_) {
            for (const key in this.params_) {
              const param = this.params_[key]
              card[key] = this.getValidParam(key, data[param.mapping])
            }
          }

          if (this.isException(card)) continue

          if (!await this.updateImportState(card)) break
        }
      }

      if (!this.stop_ && !this.pause_) {
        this.progress_ = 100
        this.log_.addSuccess(`${this.loading_.cardImportStatusSuccess_1} ${state.imported}, ${this.loading_.cardImportStatusSuccess_2} ${state.replaced}`)
      }
    } catch (err) {
      this.loginRedirect(err)
      this.log_.addError(err.message || err, this.localized_.cardErrorImport)
      throw err
    }

    if (!this.pause_) { this.loading_ = false }
  }

  async isCardImported(card) {
    let isImported = false
    try {
      await card.create()
      isImported = true
      if (!this.logDialogState_.isReplacing && !this.stop_) this.log_.addMessage(`${this.localized_.cardImportNewImport} ${card.code}`, this.localized_.cardImportNewSuccess)
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) {
          const old = await CardModel.load(card.code)
          card.user_uuid = old.user_uuid
          await card.save()
          card.replaced = true
          isImported = true
          if (!this.logDialogState_.isReplacing && !this.stop_) this.log_.addMessage(`${this.localized_.cardImport} ${card.code}`, this.localized_.cardImportReplaceSuccess)
        }
        return isImported
      }

      throw err
    }

    return isImported
  }

  async updateImportState(card) {
    const state = this.importState_

    if (await this.isCardImported(card)) ++state.imported
    if (card.replaced) ++state.replaced
    if (this.stop_) return false
    if (this.modifiedCard_) this.modifiedCard_ = null

    this.progress_ = Math.round((state.iteration * 100) / this.importData_.length) || 1
    return true
  }

  getValidParam(paramKey, data) {
    switch (paramKey) {
      case 'code':
        return CardModel.get10Code(data, this.codeFormat_)

      case 'expire':
        if (!data) return this.params_.expire.default
        switch (typeof data) {
          case 'number':
            return data
          case 'string':
          {
            const expireDate = DateTime.fromFormat(data, 'dd.MM.yyyy HH:mm:ss')
            return expireDate.isValid ? expireDate.ts : this.params_.expire.default
          }
          default: return this.params_.expire.default
        }

      case 'ext_privileges':
        if (Array.isArray(data)) {
          return data
        }

        if (typeof data === 'string') {
          if (!data.length) return Object.assign([], this.params_.ext_privileges.default)
          const extPrivilegesArr = data.split(',')
          const resArr = []
          extPrivilegesArr.forEach(extPrivilege => {
            this.availableExtPrivileges_.some(i => {
              if (i.name === extPrivilege) {
                resArr.push(extPrivilege)
                return true
              }

              return false
            })
          })
          return resArr
        }

        return Object.assign([], this.params_.ext_privileges.default)

      case 'disposable':
        if (typeof data !== 'boolean') {
          switch (data) {
            case 'false':
              return false
            case 'true':
              return true
            default:
              return this.params_.disposable.default
          }
        } else {
          return this.params_.disposable.default
        }

      default:
        if ((typeof data === 'string' && data.length === 0) || !data) {
          return this.params_[paramKey].default
        }
        return data
    }
  }

  isException(card) {
    const state = this.importState_

    if (!card.code) {
      const i = state.iteration

      this.exceptionRows_.push(card.formattedData)
      this.log_.addWarning(
        this.localized_.cardImportExeption.replace('#####', i + 1),
        this.localized_.cardImportWithoutCode,
        { onclick: (e, rowNum, msgNum) => { this.logDialogState_.isReplacing = true; this.createLogDialog(card, i, rowNum, msgNum) } }
      )
      if (this.log_.isExceptionPaused) { this.createLogDialog(card); --state.iteration }

      return true
    }

    return false
  }

  createLogDialog(card, order, rowNum, msgNum) {
    const state = this.importState_
    const params = this.params_
    const logDialog = this.logDialogState_
    let count = state.iteration + 1

    if (order !== undefined) { count = order + 1 }
    logDialog.nums = { order, rowNum, msgNum }

    this.modifiedCard_ = card
    const model = this.modifiedCard_
    const controls = [
      { class: TextInput, attrs: { model, model_prop: 'code', name: params.code.display_name } },
      { class: NumberInput, attrs: { model, model_prop: 'privilege', name: params.privilege.display_name } },
      {
        class: BooleanSelect,
        attrs: {
          model,
          model_prop: 'disposable',
          name: params.disposable.display_name,
          true_name: this.localized_.cardDisposableValueTrue,
          false_name: this.localized_.cardDisposableValueFalse
        }
      },
      { class: ExpireInput, attrs: { model, model_prop: 'expire', name: params.expire.display_name } },
      { class: TextInput, attrs: { model, model_prop: 'comment', name: params.comment.display_name } },
      {
        class: LinkControl,
        attrs:
        {
          model,
          model_prop: 'user_uuid',
          name: this.localized_.cardUserUuidInputLabel,
          text: this.localized_.cardUserUuidInputValueEmpty
        }
      },
      {
        class: CheckListInput,
        attrs: {
          model,
          model_prop: 'ext_privileges',
          name: params.ext_privileges.display_name,
          options: this.availableExtPrivileges_.map(priv => ({ value: priv.name, name: priv.description }))
        }
      }
    ]

    const confirmCb = async () => {
      logDialog.body = null

      if (logDialog.isReplacing) {
        if (await this.isCardImported(this.modifiedCard_)) {
          this.log_.replaceMessage(
            rowNum,
            msgNum,
            `${this.localized_.cardImportLogRow} ${count}, ${logDialog.isExist ? this.localized_.cardImportLogAddWithReplace.replace('#####', card.code) : `${this.localized_.cardImportLogNew} ${card.code}`}`,
            this.localized_.cardImportFixCode,
            'success',
            '.text-success'
          )
          this.modifiedCard_ = null
          ++state.imported
          if (logDialog.isExist) ++state.replaced
          logDialog.isReplacing = false
        }
      } else {
        this.onImport()
      }
    }
    const cancelCb = () => {
      logDialog.body = null
      this.modifiedCard_ = null
      if (!logDialog.isReplacing) {
        ++state.iteration
        this.onImport()
      } else {
        logDialog.isReplacing = false
      }
    }
    const skipAllCb = () => { this.log_.isExceptionPaused = false; cancelCb() }

    if (!this.modifiedCard_.code) logDialog.isActive = false

    const action = logDialog.isExist ? this.localized_.cardImportActionExistTrue : this.localized_.cardImportActionExistFalse
    logDialog.body = m(CustomDialog, {
      header: `${this.localized_.cardImportLogRow} ${count}`,
      showConfirmBtn: false,
      showCancelBtn: false,
      confirmCb,
      cancelCb,
      body: controls.map(control => m('.mb-1', [
        m(control.class, control.attrs, [])
      ])),
      footer: [
        (!logDialog.isReplacing) ? m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => skipAllCb() }, this.localized_.globalButtonSkipAll) : null,
        m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => cancelCb() }, this.localized_.globalButtonCancel),
        m('button.btn.btn-outline-primary.ml-2', {
          type: 'button',
          disabled: !logDialog.isActive,
          onclick: () => confirmCb(),
          style: { width: '100px' }
        }, logDialog.showSpinner ? m('.spinner-border.spinner-border-sm.mx-4') : action),
      ]
    })

    m.redraw()
  }

  createDefaultParamsCard_() {
    return m('.col-xl-6.mb-3.mb-xl-0', [
      m('.card.shadow', [
        m('.form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
          m('.mb-2', [
            // Default parameters values
            m('h5.card-title', this.localized_.cardImportDefaultValueTitle),

            // Privilege
            m('.mb-1', [
              m(NumberInput, {
                name: this.params_.privilege.display_name,
                model: this.params_.privilege,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Disposable
            m('.mb-1', [
              m(BooleanSelect, {
                name: this.params_.disposable.display_name,
                true_name: this.localized_.cardDisposableValueTrue,
                false_name: this.localized_.cardDisposableValueFalse,
                model: this.params_.disposable,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Expire
            m('.mb-1', [
              m(ExpireInput, {
                name: this.params_.expire.display_name,
                model: this.params_.expire,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Comment
            m('.mb-1', [
              m(TextInput, {
                name: this.params_.comment.display_name,
                model: this.params_.comment,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Extra privileges
            CardModel.EXT_PRIVILEGES.length ? m('.mb-4', [
              m(CheckListInput, {
                name: this.params_.ext_privileges.display_name,
                options: CardModel.EXT_PRIVILEGES.map(priv => ({ value: priv.name, name: priv.description })),
                model: this.params_.ext_privileges,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]) : null,
          ])
        ])
      ])
    ])
  }

  createAccordanceParamsCard_() {
    return m('.col-xl-6', [
      m('.card.shadow', [
        m('.form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

          // Parameters accordance
          m('h5.card-title', this.localized_.cardImportAccordanceParamsTitle),
          Object.keys(this.params_).map(key => {
            const param = this.params_[key]

            const emptyOptionArr = [{
              value: -1,
              name: ''
            }]
            const options = this.importCols_.map((col, i) => ({
              value: i,
              name: `${col} (поле ${i + 1})`,
            }))

            return m('.mb-1', [
              m(SelectInput, {
                name: param.display_name,
                options: [...emptyOptionArr, ...options],
                model: param,
                model_prop: 'mapping',
                disabled: this.loading_
              })
            ])
          }),
        ])
      ])
    ])
  }

  createProcessPanel_() {
    return m(
      ProcessPanel,
      {
        name: this.localized_.cardImportPanelTitle,
        progress: this.progress_,
        disabled: !this.importData_.length,
        isStarted: this.loading_,
        isPaused: this.pause_,
        isStopped: this.stop_,
        startCb: () => this.onImport(),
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
                  onclick: () => { if (!this.loading_) this.skipHeader_ = !this.skipHeader_ },
                  checked: this.skipHeader_,
                  disabled: this.loading_
                }),
                m('label.custom-control-label', {
                  for: 'checkSkipHeaderCard'
                }, this.localized_.cardImportSkipTitle)
              ])
              : null,

            // checkbox replace
            m('.custom-control.custom-checkbox.mr-2', [
              m('input.custom-control-input', {
                id: 'checkReplaceCard',
                type: 'checkbox',
                onclick: () => { if (!this.loading_) this.replacePresent_ = !this.replacePresent_ },
                checked: this.replacePresent_,
                disabled: this.loading_
              }),
              m('label.custom-control-label', {
                for: 'checkReplaceCard'
              }, this.localized_.cardImportReplaceLabel)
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
              }, this.localized_.cardImportExeptStopLabel)
            ]),
          ])
        ]
      }
    )
  }

  view() {
    return m('card_import', [
      m('#card_import_status'),
      // header
      m('nav.navbar.navbar-light.bg-light.mb-4.shadow', [
        m('form.form-inline.mt-2', { onsubmit: event => { event.preventDefault(); this.onUpload() } }, [

          // Select format
          m('.mr-2.mb-2', {}, [
            m(SelectInput, {
              options: [
                { value: 'CSV', name: this.localized_.exportFormatJSON },
                { value: 'JSON', name: this.localized_.exportFormatCSV }
              ],
              disabled: this.loading_,
              model: this,
              model_prop: 'format_'
            }),
          ]),

          this.format_ === 'CSV'
            // Choose delimiter
            ? m('.mr-2.mb-2', {}, [
              m(SelectInput, {
                options: [
                  { value: ';', name: this.localized_.exportDelimeterSemicolonValue },
                  { value: ',', name: this.localized_.exportDelimeterCommaValue },
                  { value: '\t', name: this.localized_.exportDelimeterTabValue }
                ],
                disabled: this.loading_,
                model: this,
                model_prop: 'delimiter_'
              }),
            ])
            : null,

          // Choose encoding
          m('.mr-2.mb-2', {}, [
            m(SelectInput, {
              options: [
                { value: 'UTF-8', name: this.localized_.codeUTF8 },
                { value: 'CP1251', name: this.localized_.codeCP1251 },
              ],
              disabled: this.loading_,
              model: this,
              model_prop: 'encoding_'
            }),
          ]),

          // Choose code format
          m('.mr-2.mb-2', {}, [
            m(SelectInput, {
              options: [
                { value: '10', name: this.localized_.cardImportCodeDec },
                { value: '16', name: this.localized_.cardImportCodeHex },
                { value: 'perco', name: this.localized_.cardImportCodePerco },
              ],
              disabled: this.loading_,
              model: this,
              model_prop: 'codeFormat_'
            }),
          ]),

          // Browse file
          m('.input-group.mr-2.mb-2', { style: 'width: 500px' }, [
            m('.custom-file', [
              m('input.custom-file-input#import_file_input', {
                type: 'file',
                accept: this.format_ === 'JSON' ? '.json' : '.csv',
                disabled: this.loading_,
                onchange: m.withAttr('files', files => this.onBrowse(files))
              }),
              m('label.custom-file-label', {
                for: 'import_file_input',
                'data-browse': this.localized_.globalUploadFileLabel,
                style: 'justify-content: left'
              }, this.file_ ? this.file_.name : this.localized_.globalUploadNoFile)
            ])
          ]),

          m('button.btn.btn-outline-dark.mb-2', { type: 'submit', disabled: !this.file_ || this.loading_ }, this.localized_.cardImportButtonAnalysData)
        ]) // form
      ]),
      // end of header

      // body
      m('.row', m('.col-xl-11', m('.row', [
        this.createDefaultParamsCard_(),
        this.format_ !== 'JSON' ? this.createAccordanceParamsCard_() : null,
      ]))),
      m(
        LogAccordion,
        {
          logState: this.log_,
          name: this.localized_.cardImportLogHeader,
          children: [
            // exporter
            this.exceptionRows_.length !== 0 && m('.card.mb-2',
              m(TableExporter, {
                name: this.localized_.cardImportExportError,
                rows: this.exceptionRows_,
                keys: ['code', 'privilege', 'disposable', 'expire', 'comment', 'ext_privileges'],
                format: this.format_,
                delimiter: this.delimiter_,
                fileName: 'cards_error_export_'
              }))
          ]
        }
      ),

      // footer
      m('.sticky-bottom.sticky-with-border.mt-2', { style: 'z-index: 1' }, [
        m('.card.shadow', [
          m('form.card-body', [
            this.createProcessPanel_(),
          ])
        ])
      ]),

      this.logDialogState_.body,

      // confirm leave dialog
      this.loading_ ? m('#confirm_leave', { style: 'display: none' }) : null
    ]) // card_import
  }
}

export default CardImport
