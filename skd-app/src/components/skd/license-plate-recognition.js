import m from 'mithril'
import BasicComponent from '../common/basic-component'
import CardForm from '../common/card-form'
import TextInput from '../common/controls/text-input'
import LicensePlateRecognitionModel from '../../models/license-plate-recognition'
import SelectInput from '../common/controls/select-input'
import AccessPointsFactory from '../../models/access-point/access-points-factory'

export default class LicensePlateRecognition extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'license_plate_recognition'
    this.componentPath_ = '/skd/license_plate_recognition'
    this.card_ = new LicensePlateRecognitionModel()
    this.controls_ = [{
      class: TextInput,
      attrs: {
        model_prop: 'name',
        name: 'Имя',
        required: true
      }
    }, {
      class: TextInput,
      attrs: {
        model_prop: 'onvif_url',
        name: 'ONVIF URL',
        text: '',
        required: true
      }
    }, {
      class: SelectInput,
      attrs: {
        model_prop: 'type',
        name: 'Тип',
        options: [
          { value: 'RVI', name: 'RVI' },
          { value: 'ONVIF', name: 'ONVIF' }
        ],
        required: true
      }
    },
    {
      class: TextInput,
      attrs: {
        model_prop: 'login',
        name: 'Логин',
        text: '',
        required: false
      }
    },
    {
      class: TextInput,
      attrs: {
        model_prop: 'password',
        name: 'Пароль',
        text: '',
        required: false,
        type: 'password'
      }
    }]

    this.models_ = []
    this.mPoints_ = new Map()
  }

  oninit() {
    LicensePlateRecognitionModel.loadAll()
      .then(models => {
        this.models_ = models
        return AccessPointsFactory.loadAll()
      })
      .then(points => {
        this.mPoints_.clear()
        points.forEach(point => this.mPoints_.set(point.uuid, point.name, point.login, point.password))
      })
      .catch(this.onError('Не удалось сохранить'))
  }

  onCreated(model) {
    this.models_.push(model)
    this.card_ = new LicensePlateRecognitionModel()
  }

  componentView() {
    return m('.col-md-11', [
      m('.row', [
        this.models_.map(config => m('.col-xl-6.mb-4', m(CardForm, {
          model: config,
          name: config.name,
          edit_form: true,
          controls: config.link_to_access_point_uuid
            ? [
              ...this.controls_,
              {
                class: TextInput,
                attrs: {
                  model: { link_to_access_point_uuid: this.mPoints_.get(config.link_to_access_point_uuid) || '' },
                  model_prop: 'link_to_access_point_uuid',
                  name: 'Точка прохода',
                  disabled: true
                }
              }
            ]
            : this.controls_,
          deleteDialog: {
            header: 'Удалить устройство?',
            redirect: this.componentPath_
          },
          on_deleted: () => { this.models_ = this.models_.filter(item => item.data_.uuid !== config.data_.uuid) }
        }))),
        m('.col-xl-6.mb-4', m(CardForm, {
          model: this.card_,
          name: this.card_.name,
          edit_form: false,
          controls: this.controls_,
          redirect: this.componentPath_,
          on_created: this.onCreated.bind(this)
        }))
      ]) // row
    ])
  }
}
