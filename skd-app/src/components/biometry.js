import m from 'mithril'

import BasicComponent from './common/basic-component'
import BiometryModel from '../models/biometry'
import VpnMember from '../models/vpn-members'
import DeviceModel from '../models/device'
import Validations from '../utils/validations'

import CardForm from './common/card-form'
import TextInput from './common/controls/text-input'
import SelectInput from './common/controls/select-input'
import SelectByController from './common/controls/select-by-controller'

class Biometry extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'biometry'
    this.componentPath_ = '/skd/biometry'

    this.emptyOption_ = { name: '', value: '' }
    this.controllerOptions_ = [{ name: 'выберите контроллер', value: '' }]

    this.cardsOrder_ = []
    this.cardsState_ = {}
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
      //   class: SelectInput,
      //   attrs: {
      //     model_prop: 'type',
      //     name: 'Тип',
      //     options: [
      //       { name: 'Отпечатки пальцев', value: 'fingers' },
      //       { name: 'Лицо', value: 'face' }
      //     ],
      //     required: true
      //   }
      // },
      // {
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
      })
      .catch(this.onError.bind(this))
  }

  getSubdeviceOptions(controllerSerial) {
    return new Promise((res, rej) => {
      const options = [this.emptyOption_]
      DeviceModel.loadByController(controllerSerial)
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
          res(options)
        })
        .catch(err => rej(err))
    })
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

  componentView() {
    return m('.row', [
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
              {
                class: SelectByController,
                attrs: {
                  model,
                  model_prop: 'subdevice',
                  name: 'Считыватель',
                  show_spinner: cardState.showSpinner,
                  options: cardState.subdevicesOptions,
                  controller: {
                    onchange: biometryModel => {
                      if (biometryModel.controller) {
                        cardState.showSpinner = true
                        this.getSubdeviceOptions(biometryModel.controller).then(res => {
                          cardState.subdevicesOptions = res
                          cardState.showSpinner = false
                        })
                      }
                    },
                    options: this.controllerOptions_,
                    error_text: cardState.error_text
                  },
                  // show_spinner: true
                }
              }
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
            {
              class: SelectByController,
              attrs: {
                model: this.newCardState_.model,
                model_prop: 'subdevice',
                name: 'Считыватель',
                show_spinner: this.newCardState_.showSpinner,
                options: this.newCardState_.subdevicesOptions,
                controller: {
                  onchange: biometryModel => {
                    if (biometryModel.controller) {
                      this.newCardState_.showSpinner = true
                      this.getSubdeviceOptions(biometryModel.controller).then(res => {
                        this.newCardState_.subdevicesOptions = res
                        this.newCardState_.showSpinner = false
                      })
                    }
                  },
                  options: this.controllerOptions_
                }
              }
            }
          ],
          on_created: this.onCreated.bind(this),
        })
      ),
    ])
  }
}

export default Biometry
