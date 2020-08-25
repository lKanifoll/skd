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

class CardImport extends BasicComponent{
  constructor() {
    super()
    this.componentName_ = 'cards_import'
    this.componentPath_ = '/cards/import'
    this.format_ = 'CSV'
    this.file_ = null
    this.loading_ = false
    this.status_ = new Status()
    this.progress_ = 0
    this.replacePresent_ = true
    this.importCols_ = []
    this.params_ = []
    this.importData_ = []
    this.delimeter_ = ';'
    this.stop_ = false
    this.pauseState_ = {
      isPaused: false,
      iteration: null,
      imported: 0,
      replaced: 0
    }
    this.encoding_ = 'UTF-8'
    this.skipHeader_ = true
    this.availableExtPrivileges_ = []
    this.onLeave_ = event => {
      if (this.loading_ || this.progress_) {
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
    this.pauseState_ = {
      isPaused: false,
      iteration: null,
      imported: 0,
      replaced: 0
    }
  }

  onPause_() {
    const state = this.pauseState_
    const isPaused = state.isPaused

    state.isPaused = !isPaused
  }

  readImportFile() {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = event => resolve(event.target.result)
      reader.onerror = () => reject(reader.error)
      reader.readAsText(this.file_, this.encoding_)
    })
  }

  async importCard(card) {
    let imported = false
    try {
      await card.create()
      imported = true
    } catch (err) {
      if (err.status === 409) {
        if (this.replacePresent_) {
          const old = await CardModel.load(card.code)
          card.user_uuid = old.user_uuid
          await card.save()
          card.replaced = true
          imported = true
        }
        return imported
      }
      throw err
    }

    return imported
  }

  async onUpload() {
    if (!this.file_) { return }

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
    this.status_.clear()

    const pauseState = this.pauseState_
    const pausedIteration = pauseState.iteration

    this.loading_ = true
    this.stop_ = false
    let imported = pausedIteration ? pauseState.imported : 0
    let replaced = pausedIteration ? pauseState.replaced : 0
    this.progress_ = 1

    try {
      if (this.format_ === 'JSON') {
        for(let i = 0; i < this.importData_.length; ++i) {
          if(!this.loading_) break
          const card = new CardModel(this.importData_[i])
          if (await this.importCard(card)) { ++imported }
          if (card.replaced) { ++replaced }
          this.progress_ = Math.round(i*100/this.importData_.length) || 1
          m.redraw()
          if (this.stop_) { return }
        }
      } else {
        let i = pausedIteration
          ? pausedIteration
          : this.skipHeader_ ? 1 : 0

        for (i; i < this.importData_.length; ++i) {
          if(pauseState.isPaused) {
            pauseState.iteration = i
            pauseState.imported = imported
            pauseState.replaced = replaced
            break
          }
          const data = this.importData_[i]
          const card = new CardModel()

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

          const expireDate = DateTime.fromFormat(data[this.params_.expire.mapping], 'dd.MM.yyyy HH:mm:ss');
          card.expire = expireDate.isValid ? expireDate.ts : this.params_.expire.default

          const dispMapping = this.params_.disposable.mapping
          if (dispMapping > -1) { card.disposable = !(data[dispMapping] === 'false' || data[dispMapping] === '') }
          if (!card.code) { continue }
          if (card.privilege === null) { card.privilege = this.params_.privilege.default }
          if (!card.comment) { card.comment = this.params_.comment.default }
          if (!card.ext_privileges.length) { card.ext_privileges = this.params_.ext_privileges.default }

          if (await this.importCard(card)) { ++imported }
          if (card.replaced) { ++replaced }
          if (this.stop_) break
          this.progress_ = Math.round(i*100/this.importData_.length) || 1
          m.redraw()
        }
      }
      if(!this.stop_ && !pauseState.isPaused) {
        this.progress_ = 100
        this.status_.success = `Успешно импортировано карт: ${imported}, из них заменено: ${replaced}`
      }
    } catch (err) {
      this.status_.error = `Ошибка во время импорта: ${err.message}`
    }

    this.loading_ = false
  }

  getDefaultParamsCard() {
    return m('.col-lg-6 ', [
      m('.card.shadow', [
        m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
          m('.mb-2', [
            // Default parameters values
            m('h5.card-title', 'Параметры по-умолчанию (если значение не указано либо неверно)'),

            // Privilege
            m('.mb-1', {}, [
              m(NumberInput, {
                name: this.params_.privilege.display_name,
                model: this.params_.privilege,
                model_prop: 'default',
              })
            ]),

            // Disposable
            m('.mb-1', {}, [
              m(BooleanSelect, {
                name: this.params_.disposable.display_name,
                true_name: 'Многоразовая',
                false_name: 'Разовая',
                model: this.params_.disposable,
                model_prop: 'default'
              })
            ]),

            // Expire
            m('.mb-1', {}, [
              m(ExpireInput, {
                name: this.params_.expire.display_name,
                model: this.params_.expire,
                model_props: 'default'
              })
            ]),

            // Comment
            m('.mb-1', {}, [
              m(TextInput, {
                name: this.params_.comment.display_name,
                model: this.params_.comment,
                model_prop: 'default'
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
        m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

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
                model_prop: 'mapping'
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

  // getJsonParamsCard() {
  //   return m('.card.shadow', { style: 'max-width: 640px' }, [
  //     m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [
  //       // Progress bar
  //       this.progress_ ? this.getProgressBar() : null,
  //
  //       this.getCardFooter()
  //     ])
  //   ])
  // }

  getCardFooter() {
    return m('.card.shadow', [
      m('form.card-body', { onsubmit: event => { event.preventDefault(); this.onImport() } }, [

        m('.form-inline.align-items-baseline', [
          m('button.btn.btn-outline-dark.my-2', {
            type: 'submit',
            disabled: !this.importData_.length || this.loading_
          }, 'Импортировать'),

          m('button.btn.btn-outline-danger.ml-2', {
            type: 'button',
            disabled: !this.progress_ || this.stop_ || this.progress_ === 100,
            onclick: () => this.onStop_(),
          }, m('i.fa.fa-stop')),

          m('button.btn.btn-outline-dark.ml-2', {
            type: 'button',
            disabled: !this.progress_ || this.progress_ === 100,
            onclick: () => { this.onPause_(); this.onImport() }
          }, this.pauseState_.isPaused ? m('i.fa.fa-play') : m('i.fa.fa-pause')),

          m('.ml-3', {style: { flex: '1 1 auto'}}, [
            this.getProgressBar(),
            // this.progress_ ? this.getProgressBar() : null,
          ]),
        ]),

        m('.form-inline', [
          this.format_ === 'CSV'
            ? m('.custom-control.custom-checkbox.mr-2', [
              m('input.custom-control-input', { type: 'checkbox', checked: this.skipHeader_ }),
              m('label.custom-control-label', { onclick: () => { this.skipHeader_ = !this.skipHeader_ } }, 'Пропустить заголовок')
            ])
            : null,

          m('.custom-control.custom-checkbox.mr-2', [
            m('input.custom-control-input', {
              type: 'checkbox',
              checked: this.replacePresent_,
              disabled: this.loading_
            }),
            m('label.custom-control-label', {
              onclick: () => { this.replacePresent_ = !this.replacePresent_ },
              disabled: this.loading_
            }, 'Заменять существующие')
          ]),
        ])

      ])

    ])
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
                onchange: m.withAttr('files', files => files.length ? this.file_ = files[0] : this.file_ = null)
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
        // this.format_ !== 'JSON' ? this.getAccordanceParamsCard() : this.getJsonParamsCard(),
      ]),

      //footer
      m('.sticky-bottom.sticky-with-border', [
        this.getCardFooter(),
      ]),

      this.loading_ ? m('#confirm_leave', { style: 'display: none' }) : null
    ]) // card_import
  }
}

export default CardImport