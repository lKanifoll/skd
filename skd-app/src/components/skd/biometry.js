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
import InfoModel from '../../models/info'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

class Biometry extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'biometry'
    this.componentPath_ = '/skd/biometry'
    this.updateStatus_ = 'STARTED'
    this.emptyOption_ = { name: '', value: '' }
    this.controllerOptions_ = [{ name: 'выберите контроллер', value: '' }]
    this.info_ = null
    this.cardsOrder_ = []
    this.cardsState_ = {}
    this.selectedDevices_ = null
    this.newCardState_ = {
      model: new BiometryModel(),
      subdevicesOptions: [this.emptyOption_]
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
          options: [
            { name: 'BioSmart 5M', value: 'BioSmart 5M' },
            { name: 'BioSmart Quasar', value: 'BioSmart Quasar' }
          ],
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
        return InfoModel.load()
      })
      .then(info => {
        this.info_ = info
        this.checkStatus()
        this.timer_ = setInterval(() => { this.checkStatus() }, 2000)
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `Ошибка при загрузке устройств: ${err.message}`
      })
      .catch(this.onError.bind(this))
  }

  checkStatus() {
    m.request({
      method: 'GET',
      url: '/api/v1/biometry_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        if (this.connError_) { this.status_.success = 'Связь восстановлена'; this.connError_ = false }

        this.updateStatus_ = res.status // TODO
        res.devices.forEach(dev => {
          this.devicesStats_[dev.device_uuid] = {
            progress: dev.progress,
            stage: dev.stage,
            error_status: dev.error_status
          }
        })
        if (res.status !== 'STARTED' && this.devicesStats_) {
          Object.keys(this.devicesStats_).forEach(uuid => {
            const stat = this.devicesStats_[uuid]
            if (!stat.error_status) {
              stat.progress = 100
              stat.stage = 'Обновление завершено'
            }
          })
        }
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = !err.status
        this.status_.error = `Ошибка получения статуса обновления: ${err.message}`
      })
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

  startUpdate() {
    if (this.selectedDevices_) {
      Object.keys(this.selectedDevices_).forEach(uuid => {
        this.devicesStats_[uuid] = { progress: 0, stage: '' }
      })
    }

    const data = new FormData()
    if (this.selectedDevices_) {
      data.append('devices', JSON.stringify(Object.keys(this.selectedDevices_)))
    }
    m.request({
      method: 'POST',
      url: '/api/v1/biometry_update',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor,
      data
    })
      .then(() => {
        this.updateStatus_ = 'STARTED'
        if (this.selectedDevices_) {
          Object.keys(this.selectedDevices_).forEach(uuid => {
            this.devicesStats_[uuid] = { progress: 0, stage: 'Обновление загружено' }
          })
        }
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login'); return }
        this.connError_ = false
        this.status_.error = `Не удалось начать обновление: ${err.message}`
        this.updateStatus_ = 'STOPPED'
      })
  }

  componentView() {
    return [
      m('.row', m('.col-xl-6.mb-4',
      // Update button
        m('button.btn.btn-outline-dark.mt-2', {
          type: 'button',
          disabled: this.updateStatus_ !== 'STOPPED',
          onclick: () => this.startUpdate()
        }, [
          this.updateStatus_ !== 'STOPPED'
            ? m('.d-flex.align-items-center', [
              m('.spinner-grow'),
              m('span.ml-2', 'Обновление запущено')
            ])
            : 'Обновление баз данных пользователей на биометрических считывателях'
        ]))),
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
      ])
    ]
  }
}

export default Biometry
