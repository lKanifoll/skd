import m from 'mithril'

import BasicComponent from '../common/basic-component'
import BiometryModel from '../../models/biometry'
import VpnMember from '../../models/vpn-members'
import DeviceModel from '../../models/device'
import Validations from '../../utils/validations'

import CardForm from '../common/card-form'
import TextInput from '../common/controls/text-input'
import SelectInput from '../common/controls/select-input'
import DoubleSelectInput from '../common/controls/double-select-input'
import CustomDialog from '../common/custom-dialog'
import ProgressBar from '../progress-bar'
import listener from '../../services/sse-listener'

class Biometry extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'biometry'
    this.componentPath_ = '/skd/biometry'
    this.updateStatus_ = 'STARTED'
    this.emptyOption_ = { name: '', value: '' }
    this.controllerOptions_ = [{ name: 'выберите контроллер', value: '' }]
    this.cardsOrder_ = []
    this.cardsState_ = {}
    this.selectedDevices_ = null
    this.newCardState_ = {
      model: new BiometryModel(),
      subdevicesOptions: [this.emptyOption_]
    }
    this.dialog_ = {
      displayType: 'none',
      status: '',
      progress: 0,
      subdevicesUpdateStatus: {}
    }

    this.newCard_ = new BiometryModel()
    this.controls_ = [
      {
        class: TextInput,
        attrs: {
          model_prop: 'name',
          name: 'Имя',
          required: true
        }
      },
      {
        class: TextInput,
        attrs: {
          model_prop: 'serial',
          name: 'Серийный номер',
          required: true
        }
      },
      {
        class: TextInput,
        attrs: {
          model_prop: 'ip',
          name: 'IP адрес',
          placeholder: 'формат 255.255.255.255',
          required: true,
          validation: {
            text: 'Не соответствует формату 255.255.255.255',
            callback: (value) => Validations.ip(value)
          }
        }
      },
      {
        class: SelectInput,
        attrs: {
          model_prop: 'model',
          name: 'Модель',
          options: BiometryModel.availableReaderModels.map(model => ({ name: model, value: model })),
          required: true
        }
      },
      {
        class: SelectInput,
        attrs: {
          model_prop: 'identification_method',
          name: 'Способ идентификации',
          options: [
            { name: 'Только биометрия', value: 'bio' },
            { name: 'Пропуск и биометрия', value: 'card_and_bio' },
            { name: 'Пропуск, ПИН-код и биометрия', value: 'card_and_pin_and_bio' },
          ],
          required: true
        }
      }
    ]
  }

  oninit() {
    VpnMember.loadAll()
      .then(res => {
        if (res?.members.length) {
          this.controllerOptions_ = [
            { name: 'выберите контроллер', value: '' },
            ...res.members.map(model => ({ name: model.serial, value: model.serial }))
          ]
        }
        return BiometryModel.loadAll()
      })
      .then(biometryModels => {
        if (biometryModels?.length) {
          biometryModels.forEach((model, i) => {
            this.cardsState_[model.uuid] = {
              model,
              order: i,
              controller: '',
              subdevicesOptions: [this.emptyOption_]
            }
            this.cardsOrder_.push(model.uuid)
            this.dialog_.subdevicesUpdateStatus[model.uuid] = { progress: 0, stage: '', status: '' }

            if (model.subdevice) {
              const cardState = this.cardsState_[model.uuid]
              const deviceUuid = model.subdevice.split(': ')[0]
              cardState.showSpinner = true

              DeviceModel.loadByUuid(deviceUuid)
                .then(device => {
                  model.controller = device.controller

                  this.getSubdeviceOptions(model.controller)
                    .then(res => {
                      cardState.subdevicesOptions = res
                      cardState.showSpinner = false
                    })
                  // check controller existance
                  if (!this.controllerOptions_.some(option => option.value === model.controller)) {
                    cardState.errorText = `Возможно контроллер ${model.controller} был удален, выберите другой`
                  }
                })
                .catch(this.onError.bind(this))
            }
          })
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
      .catch(this.onError.bind(this))
  }

  oncreate() {
    super.oncreate()
    listener.subscribe('biometry_update', data => { this.handleBiometryUpdate(data) })
  }

  onremove() {
    super.onremove()
    listener.unsubscribe('biometry_update', data => { this.handleBiometryUpdate(data) })
  }

  getSubdeviceOptions(controllerSerial) {
    const options = [this.emptyOption_]
    return DeviceModel.loadByController(controllerSerial)
      .then(devices => {
        if (controllerSerial) {
          devices.forEach(device => {
            options.push(...device.subdevices
              .filter(subdevice => subdevice.type === 'reader')
              .map(subdevice => ({
                name: `Устройство ${device.name}: Считыватель ${subdevice.name} (${subdevice.address})`,
                value: `${device.uuid}: ${subdevice.address}`
              })))
          })
        }
        return options
      })
  }

  getDoubleSelect(cardState) {
    return {
      class: DoubleSelectInput,
      attrs: {
        name: 'Считыватель',
        show_spinner: cardState.showSpinner,
        firstSelect: {
          model: cardState.model,
          model_prop: 'controller',
          options: this.controllerOptions_,
          onchange: biometryModel => {
            if (biometryModel.controller) {
              cardState.showSpinner = true
              this.getSubdeviceOptions(biometryModel.controller)
                .then(res => {
                  cardState.subdevicesOptions = res
                  cardState.showSpinner = false
                })
                .catch(err => err)
            }
          },
          error_text: cardState.errorText
        },
        secondSelect: {
          model: cardState.model,
          model_prop: 'subdevice',
          options: cardState.subdevicesOptions,
        }
      }
    }
  }

  onCreated() {
    this.newCardState_.order = this.cardsOrder_.length
    this.cardsState_[this.newCardState_.model.uuid] = { ...this.newCardState_ }
    this.cardsOrder_.push(this.newCardState_.model.uuid)

    this.newCardState_ = {
      model: new BiometryModel(),
      subdevicesOptions: [this.emptyOption_]
    }
  }

  onDeleted(cardState) {
    this.cardsOrder_.splice(cardState.order, 1)
    delete this.cardsState_[cardState.model.uuid]
    this.cardsOrder_.forEach((uuid, i) => {
      this.cardsState_[uuid].order = i
    })
  }

  handleBiometryUpdate(data) {
    // SSE
    const dialog = this.dialog_

    if (dialog.progress < 100) {
      const parsedData = JSON.parse(data)

      if (dialog.progress > 0 && dialog.displayType !== 'subdevicesUpdate') {
        dialog.displayType = 'subdevicesUpdate'
        dialog.status = 'inProcess'
      }

      parsedData.devices.forEach(subdevice => {
        const subdeviceStatus = dialog.subdevicesUpdateStatus[subdevice.device_uuid]
        subdeviceStatus.progress = subdevice.progress
        subdeviceStatus.stage = subdevice.stage
        subdeviceStatus.status = subdevice.status
      })

      dialog.progress = this.cardsOrder_.reduce((accum, cardUuid) => accum + dialog.subdevicesUpdateStatus[cardUuid].progress, 0) / this.cardsOrder_.length
      if (dialog.progress === 100) { dialog.status = 'finished' }
      m.redraw()
    }
  }

  closeBiometryDialog() {
    const dialog = this.dialog_

    dialog.displayType = 'none'
    dialog.status = ''
    dialog.progress = 0
    dialog.subdevicesUpdateStatus = {}
    Object.keys(this.cardsState_).forEach(biometryUuid => { dialog.subdevicesUpdateStatus[biometryUuid] = { progress: 0, stage: '', status: '' } })
  }

  createDialog() {
    const dialog = this.dialog_

    const cancelCb = () => {
      this.closeBiometryDialog()
    }

    switch (dialog.displayType) {
      case 'subdevicesUpdate':
        return m(CustomDialog, {
          header: 'Обновление баз данных пользователей на биометрических считывателях',
          showCancelBtn: dialog.progress !== 100,
          showCancelCross: false,
          cancelBtnDisabled: dialog.status === 'inProcess',
          confirmBtnDisabled: dialog.status === 'inProcess',
          confirmBtnText: dialog.progress === 100 ? 'Ок' : 'Обновить',
          confirmCb: dialog.progress === 100
            ? () => { this.closeBiometryDialog() }
            : () => {
              dialog.status = 'inProcess'
              BiometryModel.updateAllSubdevices()
            },
          cancelCb,
          body: [
            dialog.status === 'inProcess'
              ? m(
                '',
                [
                  m('.mb-2', m(ProgressBar, {
                    progress: dialog.progress.toFixed(2),
                    stage: dialog.status === 'inProcess' ? 'Идет обновление' : null
                  })),
                  this.createBiometryUpdateAccordion(),
                ]
              )
              : m('.mx-5', { style: { height: '48px' } }, dialog.progress === 100
                ? 'Обновление завершено!'
                : 'Запуск обновления может занять несколько минут, в это время все считыватели биометрии не будут работать, вы уверены что хотите продолжить?')
          ]
        })

      default:
        return null
    }
  }

  createBiometryUpdateAccordion() {
    const dialog = this.dialog_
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
        )
      ]),

      // body
      m(
        '#biometryAccordionCollapse.collapse.card.overflow-auto-y.pt-2[aria-labelledby=biometryAccordionHeader][data-parent=#biometryAccordion]',
        { style: 'max-height: 640px' },
        [
          this.cardsOrder_.map(cardUuid => m('.mb-2.mx-2', m(ProgressBar, {
            progress: dialog.subdevicesUpdateStatus[cardUuid].progress,
            stage: this.cardsState_[cardUuid].model.name
          })))
        ]
      )
    ])
  }

  createHeader() {
    return m('nav.navbar.navbar-light.bg-light.shadow.mb-4', [
      m('form.form-inline.mt-2', [
        m(
          'button.btn.btn-outline-dark.mb-2',
          {
            type: 'button',
            onclick: () => {
              this.dialog_.displayType = 'subdevicesUpdate'
            },
            disabled: !Object.keys(this.cardsState_).length
          },
          [
            m('i.fas.fa-upload.mr-2'),
            'Обновление баз данных пользователей на биометрических считывателях'
          ]
        )
      ])
    ])
  }

  componentView() {
    return [
      this.createHeader(),
      m('.row', [
        this.cardsOrder_.map(cardUuid => {
          const cardState = this.cardsState_[cardUuid]
          const model = cardState.model

          return m(
            '.col-xl-6.mb-4',
            m(CardForm, {
              model,
              name: model.name,
              edit_form: true,
              controls: [
                ...this.controls_,
                this.getDoubleSelect(cardState)
              ],
              deleteDialog: {
                header: 'Удалить биометрию?',
                redirect: this.componentPath_
              },
              on_deleted: this.onDeleted.bind(this, cardState)
            })
          )
        }),

        m(
          '.col-xl-6.mb-4',
          m(CardForm, {
            model: this.newCardState_.model,
            name: this.newCardState_.model.name,
            edit_form: false,
            controls: [
              ...this.controls_,
              this.getDoubleSelect(this.newCardState_)
            ],
            on_created: this.onCreated.bind(this),
          })
        ),
      ]),
      this.createDialog()
    ]
  }
}

export default Biometry
