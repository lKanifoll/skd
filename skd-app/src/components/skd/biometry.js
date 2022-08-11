import m from 'mithril'
import listener from '../../services/sse-listener'
import notification from '../../services/notification'

import BasicComponent from '../common/basic-component'
import BiometryModel from '../../models/biometry'
import VpnMember from '../../models/vpn-members'
import DeviceModel from '../../models/device'
import StaffModel from '../../models/staff'
import Validations from '../../utils/validations'

import CardForm from '../common/card-form'
import TextInput from '../common/controls/text-input'
import SelectInput from '../common/controls/select-input'
import DoubleSelectInput from '../common/controls/double-select-input'
import CustomDialog from '../common/custom-dialog'
import ProgressBar from '../progress-bar'

class Biometry extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'biometry'
    this.componentPath_ = '/skd/biometry'
    this.emptyOption_ = { name: '', value: '' }
    this.controllerOptions_ = [{ name: 'выберите контроллер', value: '' }]
    this.cardsOrder_ = []
    this.cardsState_ = {}
    this.selectedDevices_ = null
    this.authorizationRequired = [
      'Hikvision ISAPI'
    ]
    this.newCardState_ = {
      model: new BiometryModel(),
      subdevicesOptions: [this.emptyOption_]
    }
    this.readersInUse_ = []
    this.subdevicesUpdate_ = {
      status: 'STOPPED',
      devices: []
    }
    this.dialog_ = {
      displayType: 'none',
      status: '',
      progress: 0,
      mErrors: new Map(),
    }

    this.privState_ = {
      subdevicesUpdateStatus: 'STOPPED',
      readersInUseLength: 0
    }

    this.handleNewBiometry_ = data => {
      this.onNewBiometry(data)
    }
    this.handleBiometryUpdate_ = data => {
      this.onBiometryUpdate(data)
    }
  }

  oninit() {
    listener.subscribe('staff_biometry', this.handleNewBiometry_)
    listener.subscribe('biometry_update', this.handleBiometryUpdate_)

    VpnMember.loadAll()
      .then(res => {
        if (res?.members.length) {
          this.controllerOptions_ = [
            { name: 'выберите контроллер', value: '' },
            ...res.members.map(model => ({ name: model.serial, value: model.serial }))
          ]
        }
        return this.setBiometryReadersInUse()
      })
      .then(() => this.setSubdevicesUpdate())
      .then(() => BiometryModel.loadAll())
      .then(biometryModels => {
        this.setSomeNotifications()
        if (biometryModels?.length) {
          biometryModels.forEach((model, i) => {
            this.cardsState_[model.uuid] = {
              model,
              order: i,
              controller: '',
              subdevicesOptions: [this.emptyOption_]
            }
            this.cardsOrder_.push(model.uuid)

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
                .catch(err => {
                  cardState.showSpinner = false
                  notification.addError({
                    header: err.status === 404 ? `Не найден считыватель для ${model.name}` : `Проблема со считывателем для ${model.name}`,
                    body: err.message
                  })
                })
            }
          })
        }
      })
      .catch(err => {
        if (err.status === 401) {
          m.route.set('/login')
          return
        }
        this.connError_ = false
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
  }

  onremove() {
    super.onremove()
    listener.unsubscribe('staff_biometry', this.handleNewBiometry_)
    listener.unsubscribe('biometry_update', this.handleBiometryUpdate_)
  }

  onNewBiometry() {
    // SSE
    const readersInUse = this.readersInUse_
    this.privState_.readersInUseLength = readersInUse.length

    this.setBiometryReadersInUse()
      .then(() => {
        this.setSomeNotifications()
      })
    m.redraw()
  }

  onBiometryUpdate(data) {
    // SSE
    const subdevicesUpdate = this.subdevicesUpdate_
    const dialog = this.dialog_

    this.privState_.subdevicesUpdateStatus = subdevicesUpdate.status

    const parsedData = JSON.parse(data)
    subdevicesUpdate.status = parsedData.status
    subdevicesUpdate.devices = parsedData.devices

    this.setSubdevicesUpdateProgress(parsedData)
    if (dialog.progress === 0) {
      dialog.mErrors.clear()
    }
    this.setSomeNotifications()
    if (subdevicesUpdate.status === 'STARTED') {
      this.checkReadersStatus()
    }
  }

  getReaderName(readerUuid) {
    const cardsState = this.cardsState_
    const cardsOrder = this.cardsOrder_

    return cardsState[cardsOrder.find(cardUuid => cardsState[cardUuid].model.uuid === readerUuid)]?.model.name
  }

  checkReadersStatus() {
    const dialog = this.dialog_
    const readersInUse = this.readersInUse_
    const subdevicesUpdate = this.subdevicesUpdate_

    if (dialog.displayType === 'subdevicesUpdate' && readersInUse.length) {
      this.setBiometryReaderInUseStatus(this.getReaderName(readersInUse[0].biometry_uuid), 'opened')
      return
    }

    if (subdevicesUpdate.status === 'STARTED') {
      dialog.status = 'inProcess'
    }
  }

  setSomeNotifications() {
    const subdevicesUpdate = this.subdevicesUpdate_
    const readersInUse = this.readersInUse_
    const privState = this.privState_
    const dialog = this.dialog_

    if (dialog.displayType !== 'subdevicesUpdate' && privState.subdevicesUpdateStatus === 'STOPPED' && subdevicesUpdate.status === 'STARTED') {
      notification.addInfo({
        header: 'Обновление биометрических считывателей',
        body: m('', {
          onclick: () => {
            this.onUpdateButtonClick()
          },
          style: { cursor: 'pointer' }
        }, [
          'Идёт обновление баз данных сотрудников на биометрических считывателях, пожалуйста, подождите.'
        ])
      })
    }

    if (dialog.displayType !== 'subdevicesUpdate' && privState.readersInUseLength === 0 && readersInUse.length > 0) {
      notification.addInfo({
        header: 'Считывание биометрии',
        body: 'Один или несколько считывателей ожидают считывание биометрии.'
      })
    }
  }

  setBiometryReadersInUse() {
    return new Promise((res, rej) => {
      StaffModel.getBiometryReadersInUse()
        .then((readers) => {
          this.privState_.readersInUseLength = this.readersInUse_.length
          this.readersInUse_ = readers
          res()
        })
        .catch(err => {
          rej(err)
        })
    })
  }

  setBiometryReaderInUseStatus(readerName, dialogStatus) {
    const dialog = this.dialog_

    dialog.status = dialogStatus || 'inProcess'
    dialog.description = `Считыватель ${readerName ? `${readerName} ` : ''}используется. Пожалуйста, подождите.`
  }

  setSubdevicesUpdate() {
    return new Promise((res, rej) => {
      BiometryModel.getBiometryUpdateStatus()
        .then(subdevicesUpdate => {
          this.privState_.subdevicesUpdateStatus = this.subdevicesUpdate_.status
          this.subdevicesUpdate_.status = subdevicesUpdate.status
          this.subdevicesUpdate_.devices = subdevicesUpdate.devices

          if (subdevicesUpdate.status === 'STARTED') {
            this.setSubdevicesUpdateProgress(subdevicesUpdate)
          }
          res()
        })
        .catch(err => {
          rej(err)
        })
    })
  }

  setSubdevicesUpdateProgress(data) {
    const dialog = this.dialog_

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

  getDoubleSelect(cardState, disabled) {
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
          error_text: cardState.errorText,
          disabled: !!disabled
        },
        secondSelect: {
          model: cardState.model,
          model_prop: 'subdevice',
          options: cardState.subdevicesOptions,
          disabled: !!disabled
        }
      }
    }
  }

  getAuthorizationBlock(cardState, disabled) {
    if (this.authorizationRequired.includes(cardState.model.model)) {
      return [
        {
          class: TextInput,
          attrs: {
            model_prop: 'login',
            name: 'Логин',
            placeholder: 'Логин администратора биометрического прибора',
            required: true,
            disabled: !!disabled
          }
        },
        {
          class: TextInput,
          attrs: {
            model_prop: 'password',
            name: 'Пароль',
            placeholder: 'Пароль администратора биометрического прибора',
            type: 'password',
            required: true,
            disabled: !!disabled
          }
        },
      ]
    }
    return []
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

  onUpdateButtonClick() {
    const dialog = this.dialog_

    dialog.status = 'loading'
    dialog.displayType = 'subdevicesUpdate'

    this.setSubdevicesUpdate()
      .then(() => this.setBiometryReadersInUse())
      .then(() => {
        this.checkReadersStatus()
        this.setSomeNotifications()
        if (dialog.status === 'loading') {
          dialog.status = 'opened'
        }
        m.redraw()
      })
  }

  closeBiometryDialog() {
    const dialog = this.dialog_

    dialog.displayType = 'none'
    dialog.status = ''
    dialog.progress = 0
    dialog.mErrors.clear()
  }

  createDialog() {
    const dialog = this.dialog_
    const readersInUse = this.readersInUse_

    const cancelCb = () => {
      this.closeBiometryDialog()
    }

    switch (dialog.displayType) {
      case 'subdevicesUpdate':
        return m(CustomDialog, {
          header: 'Обновление баз данных сотрудников на биометрических считывателях',
          showCancelBtn: dialog.status !== 'finished',
          cancelBtnDisabled: dialog.status === 'inProcess',
          confirmBtnDisabled: dialog.status === 'inProcess' || !!readersInUse.length,
          confirmBtnText: dialog.status === 'finished' ? 'Ок' : 'Обновить',
          confirmCb: dialog.status === 'finished'
            ? () => {
              this.closeBiometryDialog()
            }
            : () => {
              dialog.status = 'loading'
              BiometryModel.updateAllSubdevices()
                .then(() => {
                  dialog.status = 'finished'
                })
                .catch(err => {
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

  createSubdeviceUpdateDialogBody() {
    const dialog = this.dialog_
    const subdevicesUpdate = this.subdevicesUpdate_
    const readersInUse = this.readersInUse_

    switch (dialog.status) {
      case 'loading':
        return m(
          '.mx-5',
          m('.text-center', m('.spinner-border.text-secondary.m-5'))
        )

      case 'opened':
        return (subdevicesUpdate.status !== 'STARTED' && readersInUse.length)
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
    const subdevicesUpdate = this.subdevicesUpdate_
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
          subdevicesUpdate.devices.map(reader => m('.mb-2.mx-2', m(
            ProgressBar,
            {
              progress: reader.progress.toFixed(2),
              stage: this.cardsState_[reader.device_uuid]?.name,
              styleClass: reader.error_status ? '.bg-danger' : ''
            }
          )))
        ]
      )
    ])
  }

  createBiometryUpdateErrorsList() {
    const dialog = this.dialog_

    return Array.from(dialog.mErrors).map(([readerUuid, errStatus]) => m(
      '.alert.alert-danger.alert-dismissable.fade.show',
      `Считыватель ${this.getReaderName(readerUuid)}. ${errStatus}`
    ))
  }

  createHeader() {
    return m('nav.navbar.navbar-light.bg-light.shadow-sm.mb-4', [
      m('form.form-inline.mt-2', [
        m(
          'button.btn.btn-outline-dark.mb-2',
          {
            type: 'button',
            onclick: () => {
              this.onUpdateButtonClick()
            },
            disabled: !Object.keys(this.cardsState_).length
          },
          [
            m('i.fas.fa-upload.mr-2'),
            'Обновление баз данных сотрудников на биометрических считывателях'
          ]
        )
      ])
    ])
  }

  createCard(cardState, isNew) {
    const model = cardState.model
    const disabled = this.subdevicesUpdate_.status === 'STARTED' || this.readersInUse_.some(reader => reader.biometry_uuid === model.uuid)

    return m(
      '.col-xl-6.mb-4',
      m(CardForm, {
        model,
        name: model.name,
        edit_form: !isNew,
        disabled,
        controls: [
          ...this.getControls(disabled),
          ...this.getAuthorizationBlock(cardState, disabled),
          this.getDoubleSelect(cardState, disabled)
        ],
        deleteDialog: isNew ? undefined : {
          header: 'Удалить биометрию?',
          redirect: this.componentPath_
        },
        on_deleted: isNew ? undefined : this.onDeleted.bind(this, cardState),
        on_created: isNew ? this.onCreated.bind(this) : undefined,
      })
    )
  }

  getControls(disabled) {
    /** два поля закомменчены и для них установлены значения по умолчанию в соответствии с задачей SKD-1098 */
    return [
      {
        class: TextInput,
        attrs: {
          model_prop: 'name',
          name: 'Имя',
          required: true,
          disabled: !!disabled
        }
      },
      // {
      //   class: TextInput,
      //   attrs: {
      //     model_prop: 'serial',
      //     name: 'Серийный номер',
      //     required: true,
      //     disabled: !!disabled
      //   }
      // },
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
          },
          disabled: !!disabled
        }
      },
      {
        class: SelectInput,
        attrs: {
          model_prop: 'model',
          name: 'Модель',
          options: BiometryModel.availableReaderModels.map(model => ({ name: model, value: model })),
          required: true,
          disabled: !!disabled,
          onchange: (e) => {
            this.selectedModel_ = e.model
          }
        },
      },
    ]
  }

  componentView() {
    return [
      this.createHeader(),
      m('.row', m('.col-xl-10', [
        m('.row', [
          this.cardsOrder_.map(cardUuid => this.createCard(this.cardsState_[cardUuid])),
          this.createCard(this.newCardState_, true)
        ]),
      ])),
      this.createDialog()
    ]
  }
}

export default Biometry
