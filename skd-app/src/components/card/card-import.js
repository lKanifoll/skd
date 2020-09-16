'use strict'
import m from 'mithril'
import BasicComponent from '../common/basic-component'
import Status from '../status'
import CardModel from '../../models/card'
import Papa from 'papaparse'
import { DateTime } from 'luxon'
import TextInput from '../common/controls/text-input'
import NumberInput from '../common/controls/number-input'
import BooleanSelect from '../common/controls/boolean-select'
import ExpireInput from '../common/controls/expire-input'
import SelectInput from '../common/controls/select-input'
import CheckListInput from '../common/controls/checklist-input'
import Log from '../common/log/log'
import LogAccordion from '../common/log/log-accordion/view'
import LogDialog from "../common/log/log-dialog/view"
import Exporter from '../common/exporter'
import ProcessPanel from "../common/process-panel"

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
      throw err
      this.onError(err)
    }

  }

  onremove() {
    this.stop_ = true
    window.removeEventListener('beforeunload', this.onLeave_)
    m.mount(document.getElementById('card_import_status'), null)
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
      this.status_.error = `Ошибка при чтении файла импорта: ${err.message}`
    }
    this.loading_ = false
    m.redraw()
  }

  async onImport() {
    // Validate default parameters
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
          const card = new CardModel(this.importData_[state.iteration])

          if(!await this.updateImportState(card)) break
        }
      } else {
        if(!this.progress_) state.iteration = this.skipHeader_ ? 1 : 0

        for (state.iteration; state.iteration < this.importData_.length; ++state.iteration) {
          if(this.pause_) break

          const data = this.importData_[state.iteration]
          const card = new CardModel()

          //import columns (params)
          for (const key in this.params_) {
            const param = this.params_[key]

            if(key === 'expire') continue

            if (param.mapping > -1) {

              // import extra privileges
              if(key === 'ext_privileges') {
                const extPrivilegesArr = data[param.mapping].split(',')
                  extPrivilegesArr.forEach(extPrivilege => {
                    this.availableExtPrivileges_.some(i => {
                      if(i.name === extPrivilege) {
                        card.ext_privileges.push(extPrivilege)
                        return true
                      }
                    })
                  })
              } else {
                card[key] = data[param.mapping]
              }

            }
            else {
              card[key] = param.default
            }
          }

          //import expire date
          const expireDate = DateTime.fromFormat(data[this.params_.expire.mapping], 'dd.MM.yyyy HH:mm:ss');
          card.expire = expireDate.isValid ? expireDate.ts : this.params_.expire.default

          //set exceptions
          if (!card.code) {
            this.exceptionRows_.push(card.formatData)
            this.log_.addWarning(`строка ${state.iteration} пропущена`, 'Отсутсвует код')
            this.showLogDialog()
            continue
          }

          //set default value if necessary
          const dispMapping = this.params_.disposable.mapping
          if (dispMapping > -1) { card.disposable = !(data[dispMapping] === 'false' || data[dispMapping] === '') }
          if (card.privilege === null) { card.privilege = this.params_.privilege.default }
          if (!card.comment) { card.comment = this.params_.comment.default }
          if (!card.ext_privileges.length) { card.ext_privileges = this.params_.ext_privileges.default }

          // if(state.iteration === 50) throw 'Йа ошибко!!!'
          if(!await this.updateImportState(card)) break
          this.log_.addMessage(`code ${card.code}`,'Импортировано')
        }
      }
      if(!this.stop_ && !this.pause_) {
        this.progress_ = 100
        this.log_.addSuccess(`Успешно импортировано карт: ${state.imported}, из них заменено: ${state.replaced}`)
      }
    } catch (err) {
      // this.onPause_()
      this.log_.addError(err.message || err,'Ошибка импорта')
      // this.status_.error = `Ошибка во время импорта: ${err.message}`
    }

    if(!this.pause_) this.loading_ = false
  }

  async importCard(card) {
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

    if (await this.importCard(card)) ++state.imported
    if (card.replaced) ++state.replaced
    if (this.stop_) return false

    this.progress_ = Math.round(state.iteration * 100 / this.importData_.length) || 1
    m.redraw()
    return true
  }

  showLogDialog() {
    console.log(this)
    m.render(document.getElementById('log-dialog-component'),
      m(LogDialog,
        {
          logState: this.log_,
          question: 'wtf',
          confirmCb: () => this.onImport(),
          cancelCb: () => this.onPause_()
        },
        m('form.card-body', [
          this.importCols_.map((colName, i) => {
            return m('.mb-1', [
              m(TextInput, {
                name: colName,
                model: this.importData_[this.importState_.iteration],
                model_prop: i,
              })
            ])
          }),
      ]))
    )
  }

  getDefaultParamsCard() {
    return m('.col-lg-6 ', [
      m('.card.shadow', [
        m('.form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
          m('.mb-2', [
            // Default parameters values
            m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),

            // Privilege
            m('.mb-1', {}, [
              m(NumberInput, {
                name: this.params_.privilege.display_name,
                model: this.params_.privilege,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Disposable
            m('.mb-1', {}, [
              m(BooleanSelect, {
                name: this.params_.disposable.display_name,
                true_name: 'Многоразовая',
                false_name: 'Разовая',
                model: this.params_.disposable,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Expire
            m('.mb-1', {}, [
              m(ExpireInput, {
                name: this.params_.expire.display_name,
                model: this.params_.expire,
                model_props: 'default',
                disabled: this.loading_
              })
            ]),

            // Comment
            m('.mb-1', {}, [
              m(TextInput, {
                name: this.params_.comment.display_name,
                model: this.params_.comment,
                model_prop: 'default',
                disabled: this.loading_
              })
            ]),

            // Extra privileges
            m('.mb-4', {}, [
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

  getAccordanceParamsCard() {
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

            return m('.mb-1', {}, [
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

  getProcessPanel() {
    return m(
      ProcessPanel,
      {
        name: 'Импортировать',
        progress: this.progress_,
        disabled: !this.importData_.length,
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
    // return m('.card.shadow', [
    //   m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
    //
    //     m('.form-inline.align-items-baseline', [
    //       // import button
    //       m('button.btn.btn-outline-dark.my-2', {
    //         type: 'submit',
    //         disabled: !this.importData_.length || this.loading_ || this.pause_ || this.progress_ === 100
    //       }, 'Импортировать'),
    //
    //       //TODO совместить кнопки import и pause/play
    //
    //       // pause/play button
    //       m('button.btn.btn-outline-dark.ml-2', {
    //         type: 'button',
    //         onclick: () => this.pause_ ? this.onImport() : this.onPause_(),
    //         disabled: !this.progress_ || this.progress_ === 100
    //       }, this.pause_ ? m('i.fa.fa-play') : m('i.fa.fa-pause')),
    //
    //       // stop button
    //       m('button.btn.btn-outline-danger.ml-2', {
    //         type: 'button',
    //         onclick: () => this.onStop_(),
    //         disabled: !this.progress_ || this.stop_ || this.progress_ === 100,
    //       }, m('i.fa.fa-stop')),
    //
    //       // progress bar
    //       m('.ml-3', { style: { flex: '1 1 auto' } }, [
    //         this.getProgressBar(),
    //       ]),
    //     ]),
    //
    //     // checkbox line
    //     // m('.form-inline', [
    //     //   // checkbox skip header
    //     //   this.format_ === 'CSV'
    //     //     ? m('.custom-control.custom-checkbox.mr-2', [
    //     //         m('input.custom-control-input', {
    //     //           id: "checkSkipHeaderCard",
    //     //           type: 'checkbox',
    //     //           onclick: () => { if(!this.loading_) this.skipHeader_ = !this.skipHeader_ },
    //     //           checked: this.skipHeader_,
    //     //           disabled: this.loading_
    //     //         }),
    //     //         m('label.custom-control-label', {
    //     //           for: 'checkSkipHeaderCard'
    //     //         }, 'Пропустить заголовок')
    //     //       ])
    //     //     : null,
    //     //
    //     //   // checkbox replace
    //     //   m('.custom-control.custom-checkbox.mr-2', [
    //     //     m('input.custom-control-input', {
    //     //       id: "checkReplaceCard",
    //     //       type: 'checkbox',
    //     //       onclick: () => { if(!this.loading_) this.replacePresent_ = !this.replacePresent_ },
    //     //       checked: this.replacePresent_,
    //     //       disabled: this.loading_
    //     //     }),
    //     //     m('label.custom-control-label', {
    //     //       for: 'checkReplaceCard'
    //     //     }, 'Заменять существующие')
    //     //   ]),
    //     // ])
    //
    //   ])
    //
    // ])
  }

  getProgressBar() {
    return m('.progress.mb-2', [
      m('.progress-bar.progress-bar-striped', {
        role: 'progressbar',
        style: `width: ${this.progress_}%`,
        class: this.progress_ >= 100 ? 'bg-success' : 'progress-bar-animated'
      }, `${this.progress_}%`)
    ])
  }

  view() {
    return m('card_import', [
      m('#card_import_status'),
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
      ]), // nav

      // body
      m('.row', [
        this.format_ !== 'JSON' ? this.getDefaultParamsCard() : null,
        this.format_ !== 'JSON' ? this.getAccordanceParamsCard() : null,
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
            this.getProcessPanel(),
          ])
        ])
      ]),

      m('#log-dialog-component'),
      // m(LogDialog, {
      //   logState: this.log_,
      //   question: 'wtf',
      //   confirmCb: () => alert('Yhea'),
      //   cancelCb: () => alert('no')
      // }, m('', 'hi!')),

      //confirm leave dialog
      this.loading_ ? m('#confirm_leave', { style: 'display: none' }) : null
    ]) // card_import
  }
}

export default CardImport