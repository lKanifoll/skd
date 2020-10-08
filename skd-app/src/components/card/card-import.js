'use strict'
import m from 'mithril'
import BasicComponent from '../common/basic-component'
import Status from '../status'
import CardModel from '../../models/card'
import Papa from 'papaparse'
import { DateTime } from 'luxon'
import Log from '../common/log/log'
import LogAccordion from '../common/log/log-accordion/view'
import CustomDialog from "../common/custom-dialog";
import Exporter from '../common/exporter'
import ProcessPanel from "../common/process-panel"
import AuthService from "../../services/auth";
import Util from "../../util";

import TextInput from '../common/controls/text-input'
import NumberInput from '../common/controls/number-input'
import BooleanSelect from '../common/controls/boolean-select'
import ExpireInput from '../common/controls/expire-input'
import SelectInput from '../common/controls/select-input'
import CheckListInput from '../common/controls/checklist-input'
import LinkControl from "../common/controls/link-control"

class CardImport extends BasicComponent{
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
      isExceptionPaused: true
    })
    this.exceptionRows_ = []
    this.progress_ = 0
    this.importCols_ = []
    this.params_ = []
    this.importData_ = []
    this.delimeter_ = ';'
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
    this.availableExtPrivileges_ = []
    this.modifiedCard_ = null
    this.oldState_ = {
      code: null,
      format: this.format_
    }
    this.logDialogState_ = {
      body: null,
      isExist: false,
      isActive: false,
      showSpinner: false
    }
    this.onLeave_ = event => {
      if (this.loading_) {
        const msg = 'Процесс импорта ещё не закончен, вы уверены, что хотите уйти?'
        event.preventDefault()
        event.returnValue = msg
        return msg
      }
    }
  }

  oninit(vnode) {
    super.oninit(vnode)
    this.params_ = {
      code: {
        display_name: 'Код',
        mapping: -1
      },
      privilege: {
        display_name: 'Уровень привилегий',
        mapping: -1,
        default: 1
      },
      disposable: {
        display_name: 'Тип',
        mapping: -1,
        default: false
      },
      expire: {
        display_name: 'Время действия',
        mapping: -1,
        default: DateTime.local().plus({ years: 1 }).endOf('day').toMillis()
      },
      comment: {
        display_name: 'Описание',
        mapping: -1,
        default: `Импортирована ${DateTime.local().toFormat('dd.MM.yyyy в HH:mm')}`
      },
      ext_privileges: {
        display_name: 'Дополнительные привилегии',
        mapping: -1,
        default: []
      }
    }
  }

  async oncreate() {
    this.stop_ = false
    window.addEventListener('beforeunload', this.onLeave_)
    try {
      m.mount(document.getElementById('card_import_status'), this.status_)
      this.availableExtPrivileges_ = await CardModel.getExtPrivileges()
    } catch (err) {
      this.loginRedirect(err)
      throw err
      this.onError(err)
    }

  }

  onupdate(vnode) {
    const modifiedCard = this.modifiedCard_
    const oldState = this.oldState_

    //update modal log dialog
    if(modifiedCard) {
      if ( modifiedCard.code && (oldState.code !== modifiedCard.code) ) {
        this.checkCardExistence(modifiedCard.code)
      }
      oldState.code = modifiedCard.code
    }

    //update header state after format changing
    if(this.format_ !== oldState.format) {
      this.file_ = null
      this.importData_ = []
      this.importCols_ = []
      oldState.format = this.format_
      m.redraw()
    }
  }

  loginRedirect(err) {
    // if (err.status === 401) { return m.route.set('/login') }
    if (err.status === 401) { return m.route.set('/login', { redirect: this.componentPath_ }) }
    // if (err.status === 401) { return m.route.set('/login', { redirect: '/cards' }) }
  }

  checkCardExistence(code) {
    const logDialog = this.logDialogState_
    logDialog.isActive = false
    logDialog.showSpinner = true
    this.showLogDialog(this.modifiedCard_)


    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/cards/${code}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then((res) => {
          logDialog.isExist = true
          logDialog.showSpinner = false
          logDialog.isActive = true
          this.showLogDialog(this.modifiedCard_)
          resolve()
        })
        .catch(err => {
          logDialog.isExist = false
          if(err.status === 404) {
            logDialog.showSpinner = false
            logDialog.isActive = true
            this.showLogDialog(this.modifiedCard_)
            reject(err)
          } else {
            this.log_.addError(err.message || err,`Ошибка ${err.status || null} при проверки карты на существование`)
            logDialog.showSpinner = false
            logDialog.isActive = true
            reject(err)
          }
        })
    })
  }

  onremove() {
    this.stop_ = true
    window.removeEventListener('beforeunload', this.onLeave_)
    m.mount(document.getElementById('card_import_status'), null)
    // m.mount(document.getElementById('log-dialog-component'), null)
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
    return files.length ? this.file_ = files[0] : this.file_ = null
  }

  async onUpload() {
    if (!this.file_) { return }
    if(this.progress_) this.onStop_()

    this.log_.clear()
    this.loading_ = true
    try {
      let data = await this.readImportFile()

      if (this.format_ === 'JSON') {
        this.importData_ = JSON.parse(data)
      } else {
        this.importData_ = Papa.parse(data, { delimeter: this.delimeter_, skipEmptyLines: true }).data
        this.importCols_ = this.importData_[0]
        const paramsKeys = Object.keys(this.params_)
        for (let i = 0; i < this.importCols_.length && i < paramsKeys.length; ++i) {
          this.params_[paramsKeys[i]].mapping = i
        }
      }
    } catch (err) {
      this.loginRedirect(err)
      this.status_.error = `Ошибка при чтении файла импорта: ${err.message}`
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
        for(state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if(this.pause_) break
          // const card = new CardModel(this.importData_[state.iteration])
          const data = this.importData_[state.iteration]
          const card = this.modifiedCard_ ? this.modifiedCard_ : new CardModel()
          // const card = this.modifiedCard_ ? this.modifiedCard_ : new CardModel(data)

          // console.log('JSON row ', data)
          // if (data.expire) card.expire = this.getValidParam('expire', data.expire)

          // this.setDefaultParams(card)

          for (const key in this.params_) {
            card[key] = this.getValidParam(key, data[key])
          }

          if(this.isException(card)) continue

          if(!await this.updateImportState(card)) break
        }
      } else {
        if(!this.progress_) state.iteration = this.skipHeader_ ? 1 : 0

        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if(this.pause_) break
          const data = this.importData_[state.iteration]
          const card = this.modifiedCard_ ? this.modifiedCard_ : new CardModel()

          if (!this.modifiedCard_) {
            for (const key in this.params_) {
              const param = this.params_[key]
              card[key] = this.getValidParam(key, data[param.mapping])
            }
          }

          // this.setDefaultParams(card)

          // //set default value if necessary
          // const dispMapping = this.params_.disposable.mapping
          // if (dispMapping > -1) { card.disposable = !(data[dispMapping] === 'false' || data[dispMapping] === '') }
          // if (card.privilege === null) { card.privilege = this.params_.privilege.default }
          // if (!card.comment) { card.comment = this.params_.comment.default }
          // if (!card.ext_privileges.length) { card.ext_privileges = this.params_.ext_privileges.default }

          // console.log('this', this, '\ncard', card)
          //set exceptions
          if(this.isException(card)) continue

          // if (!card.code) {
          //   this.exceptionRows_.push(card.formatData)
          //   this.log_.addWarning(`строка ${state.iteration} пропущена`, 'Отсутсвует код')
          //   if (this.log_.isExceptionPaused) { this.showLogDialog(card); --state.iteration }
          //   continue
          // }

          // if(state.iteration === 50) throw 'Йа ошибко!!!'
          if(!await this.updateImportState(card)) break
        }
      }

      if(!this.stop_ && !this.pause_) {
        this.progress_ = 100
        this.log_.addSuccess(`Успешно импортировано карт: ${state.imported}, из них заменено: ${state.replaced}`)
      }
    } catch (err) {
      // this.onPause_()
      this.loginRedirect(err)
      this.log_.addError(err.message || err,'Ошибка импорта')
      // this.status_.error = `Ошибка во время импорта: ${err.message}`
      throw err
    }

    if(!this.pause_) { this.loading_ = false }
  }

  async isCardImported(card) {
    let isImported = false
    try {
      await card.create()
      isImported = true
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) {
          const old = await CardModel.load(card.code)
          card.user_uuid = old.user_uuid
          await card.save()
          card.replaced = true
          isImported = true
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

    this.progress_ = Math.round(state.iteration * 100 / this.importData_.length) || 1
    this.log_.addMessage(`code ${card.code}`,'Импортировано')
    return true
  }

  getValidParam(paramKey, data) {
    switch(paramKey) {
      case 'expire':
        console.log('expire', data, '\ndefault ', this.params_.expire.default)
        if (!data) return this.params_.expire.default
        switch (typeof data) {
          case 'number':
            return data
          case 'string':
            const expireDate = DateTime.fromFormat(data, 'dd.MM.yyyy HH:mm:ss');
            return expireDate.isValid ? expireDate.ts : this.params_.expire.default
          default:
            return this.params_.expire.default
        }

      case 'ext_privileges':
        if (Array.isArray(data)) {
          return data
        } else if (typeof data === 'string') {
          const extPrivilegesArr = data.split(',')
          const resArr = []
          extPrivilegesArr.forEach(extPrivilege => {
            this.availableExtPrivileges_.some(i => {
              if (i.name === extPrivilege) {
                resArr.push(extPrivilege)
                return true
              }
            })
          })
          return resArr
        } else {
          return this.params_.ext_privileges.default
        }

      case 'disposable':
        if (typeof data !== 'boolean') {
          switch(data) {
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
        return data ? data : this.params_[paramKey].default

    }

    // if(card.expire) {
    //   console.log(card)
    //   const expireDate = DateTime.fromFormat(card.expire, 'dd.MM.yyyy HH:mm:ss');
    //   card.expire = expireDate.isValid ? expireDate.ts : null
    // }

    // if(card.ext_privileges) {
    //   // const extPrivilegesArr = data[param.mapping].split(',')
    //   const extPrivilegesArr = card.ext_privileges.split(',')
    //   card.ext_privileges = []
    //   extPrivilegesArr.forEach(extPrivilege => {
    //     this.availableExtPrivileges_.some(i => {
    //       if (i.name === extPrivilege) {
    //         card.ext_privileges.push(extPrivilege)
    //         return true
    //       }
    //     })
    //   })
    // }
  }

  isException(card) {
    const state = this.importState_
    if (!card.code) {
      this.exceptionRows_.push(card.formattedData)
      this.log_.addWarning(`строка ${state.iteration} пропущена`, 'Отсутсвует код')
      if (this.log_.isExceptionPaused) { this.showLogDialog(card); --state.iteration }
      return true
    }
    return false
  }

  showLogDialog(card) {
    const state = this.importState_
    const params = this.params_
    const logDialog = this.logDialogState_

    this.modifiedCard_ = card
    const model = this.modifiedCard_

    const controls = [
      { class: TextInput, attrs: { model, model_prop: 'code', name: params.code.display_name } },
      { class: NumberInput, attrs: { model, model_prop: 'privilege', name: params.privilege.display_name } },
      { class: BooleanSelect, attrs: { model, model_prop: 'disposable', name: params.disposable.display_name, true_name: 'Разовая', false_name: 'Многоразовая' } },
      { class: ExpireInput, attrs: { model, model_prop: 'expire', name: params.expire.display_name } },
      { class: TextInput, attrs: { model, model_prop: 'comment', name: params.comment.display_name } },
      { class: LinkControl, attrs: { model, model_prop: 'user_uuid', name: 'Пользователь', text: 'не привязана' } },
      { class: CheckListInput, attrs: { model, model_prop: 'ext_privileges', name: params.ext_privileges.display_name, options: this.availableExtPrivileges_.map(priv => { return { value: priv.name, name: priv.description } }) } }
    ]

    const confirmCb = () => { /*--state.iteration;*/ logDialog.body = null; this.onImport() }
    const cancelCb = () => { ++state.iteration; logDialog.body = null; this.modifiedCard_ = null; this.onImport() }
    const skipAllCb = () => { this.log_.isExceptionPaused = false; cancelCb() }

    if (!this.modifiedCard_.code) logDialog.isActive = false

    logDialog.body = m(
      CustomDialog,
      {
        header: `Строка ${state.iteration}`,
        showConfirmBtn_: false,
        showCancelBtn_: false,
        confirmCb,
        cancelCb,
        children: controls.map(control => {
          return m('.mb-1', [
            m(control.class, control.attrs, [])
          ])
        }),
        footer: [
          m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => skipAllCb() }, 'Пропустить всё'),
          m('button.btn.btn-outline-secondary.ml-2', { type: 'button', onclick: () => cancelCb() }, 'Отмена'),
          m(
            'button.btn.btn-outline-primary.ml-2',
            { type: 'button', disabled: !logDialog.isActive, onclick: () => confirmCb(), style: { width: '100px' } },
            logDialog.showSpinner
              ? m('.spinner-border.spinner-border-sm.mx-4')
              : logDialog.isExist
                ? 'Заменить'
                : 'Добавить'
          ),
        ]
      },
    )
  }

  getDefaultParamsCard_() {
    console.log('expire.default', this.params_.expire.default)
    return m('.col-lg-6 ', [
      m('.card.shadow', [
        m('.form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
          m('.mb-2', [
            // Default parameters values
            m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),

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
                true_name: 'Разовая',
                false_name: 'Многоразовая',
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
                model_props: 'default',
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
            m('.mb-4', [
              m(CheckListInput, {
                name: this.params_.ext_privileges.display_name,
                options: CardModel.EXT_PRIVILEGES.map(priv => {
                  return { value: priv.name, name: priv.description }
                }),
                model: this.params_.ext_privileges,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),
          ])
        ])
      ])
    ])
  }

  getAccordanceParamsCard_() {
    return m('.col-lg-6', [
      m('.card.shadow', { style: 'max-width: 640px' }, [
        m('.form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

          // Parameters accordance
          m('h5.card-title', 'Соответствие параметров'),
          Object.keys(this.params_).map(key => {
            const param = this.params_[key]

            const emptyOptionArr = [{
              value: -1,
              name: ''
            }]
            const options = this.importCols_.map((col, i) => {
              return {
                value: i,
                name: `${col} (поле ${i + 1})`,
              }
            })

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

          // Progress bar
          // this.progress_ ? this.getProgressBar() : null,

          // this.getCardFooter()
        ])
      ])
    ])
  }

  getProcessPanel_() {
    return m(
      ProcessPanel,
      {
        name: 'Импортировать',
        progress: this.progress_,
        disabled: !this.importData_.length,
        isStarted: this.loading_,
        isPaused: this.pause_,
        isStopped: this.stop_,
        startCb: () => this.onImport(),
        pauseCb: () => this.onPause_(),
        stopCb: () => this.onStop_()
      },
      [
        m('.form-inline', [
          // checkbox skip header
          this.format_ === 'CSV'
            ? m('.custom-control.custom-checkbox.mr-2', [
                m('input.custom-control-input', {
                  id: "checkSkipHeaderCard",
                  type: 'checkbox',
                  onclick: () => { if(!this.loading_) this.skipHeader_ = !this.skipHeader_ },
                  checked: this.skipHeader_,
                  disabled: this.loading_
                }),
                m('label.custom-control-label', {
                  for: 'checkSkipHeaderCard'
                }, 'Пропустить заголовок')
              ])
            : null,

          // checkbox replace
          m('.custom-control.custom-checkbox.mr-2', [
            m('input.custom-control-input', {
              id: "checkReplaceCard",
              type: 'checkbox',
              onclick: () => { if(!this.loading_) this.replacePresent_ = !this.replacePresent_ },
              checked: this.replacePresent_,
              disabled: this.loading_
            }),
            m('label.custom-control-label', {
              for: 'checkReplaceCard'
            }, 'Заменять существующие')
          ]),
        ])
      ]
    )
  }

  view() {
    return m('card_import', [
      m('#card_import_status'),
      //header
      m('nav.navbar.navbar-ligth.bg-light.mb-4.shadow', [
        m('form.form-inline.mt-2', { onsubmit: event => { event.preventDefault(); this.onUpload() } }, [

          // Select format
          m('.mr-2.mb-2', {}, [
            m(SelectInput, {
              options: [
                { value: 'CSV', name: 'В формате CSV' },
                { value: 'JSON', name: 'В формате JSON' }
              ],
              disabled: this.loading_,
              model: this,
              model_prop: 'format_'
            }),
          ]),

          this.format_ === 'CSV' ?
            // Choose delitmeter
            m('.mr-2.mb-2', {}, [
              m(SelectInput, {
                options: [
                  { value: ';', name: 'разделитель ";"' },
                  { value: ',', name: 'разделитель ","' },
                  { value: '\t', name: 'разделитель табуляция' }
                ],
                disabled: this.loading_,
                model: this,
                model_prop: 'delimeter_'
              }),
            ]) : null,

          // Choose encoding
          m('.mr-2.mb-2', {}, [
            m(SelectInput, {
              options: [
                { value: 'UTF-8', name: 'кодировка UTF-8' },
                { value: 'CP1251', name: 'кодировка CP1251' },
              ],
              disabled: this.loading_,
              model: this,
              model_prop: 'encoding_'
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
                'data-browse': 'Выбрать файл импорта',
                style: 'justify-content: left'
              }, this.file_ ? this.file_.name : 'Файл импорта не выбран')
            ])
          ]),

          m('button.btn.btn-outline-dark.mb-2', { type: 'submit', disabled: !this.file_ || this.loading_ }, 'Проанализировать данные')
        ]) // form
      ]),
      //end of header

      // body
      m('.row', [
        this.getDefaultParamsCard_(),
        // this.format_ !== 'JSON' ? this.getDefaultParamsCard_() : null,
        this.format_ !== 'JSON' ? this.getAccordanceParamsCard_() : null,
      ]),
      m(LogAccordion, { logState: this.log_, name: 'Журнал импорта' }, [
        // exporter
        this.exceptionRows_.length !== 0 && m('.card.mb-2',
          m(Exporter, {
            name: 'Экспорт ошибок',
            rows: this.exceptionRows_,
            keys: ['code', 'privilege', 'disposable', 'expire', 'comment', 'ext_privileges'],
            format: this.format_,
            delimeter: this.delimeter_ })
        )
      ]),

      //footer
      m('.sticky-bottom.sticky-with-border.mt-2', [
        m('.card.shadow', [
          m('form.card-body', [
            this.getProcessPanel_(),
          ])
        ])
      ]),

      this.logDialogState_.body,

      //confirm leave dialog
      this.loading_ ? m('#confirm_leave', { style: 'display: none' }) : null
    ]) // card_import
  }
}

export default CardImport