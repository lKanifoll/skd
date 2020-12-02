import m from 'mithril'
import BasicComponent from '../common/basic-component'
import CardForm from '../common/card-form'
import TextInput from '../common/controls/text-input'
import LicensePlateRecognitionModel from '../../models/license-plate-recognition'
import SelectInput from '../common/controls/select-input'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

export default class LicensePlateRecognition extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'license_plate_recognition'
    this.componentPath_ = '/skd/license_plate_recognition'
    this.card_ = new LicensePlateRecognitionModel()
    this.controls_ = [{
      class: TextInput,
      attrs: {
        model: this.card_,
        model_prop: 'name',
        name: 'name',
        required: true
      }
    }, {
      class: SelectInput,
      attrs: {
        model: this.card_,
        model_prop: 'controller',
        name: 'Контроллер',
        options: [{ name: '', value: '' }],
        required: true
      }
    }, {
      class: TextInput,
      attrs: {
        model: this.card_,
        model_prop: 'onvif_url',
        name: 'ONVIF URL',
        text: '',
        required: true
      }
    }, {
      class: SelectInput,
      attrs: {
        model: this.card_,
        model_prop: 'type',
        name: 'Тип',
        options: [
          { value: 'RVI', name: 'RVI' },
          { value: 'ONVIF', name: 'ONVIF' }
        ],
        required: true
      }
    }]

    this.vpnMembers_ = []
    this.models_ = []
  }

  oninit() {
    LicensePlateRecognitionModel.loadAll()
      .then(models => {
        this.models_ = models
      })
      .catch(this.onError.bind(this))

    this.setVpnMembers()
  }

  onCreated(model) {
    this.models_.push(model)
    this.card_ = new LicensePlateRecognitionModel()
  }

  setVpnMembers() {
    m.request({
      method: 'GET',
      url: '/api/v1/vpn/members',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => {
        this.vpnMembers_ = res.vpn_members
        this.vpnMembers_.sort((a, b) => (a.serial < b.serial ? -1 : 1))
        this.controls_[1].attrs.options.push(...this.vpnMembers_.map(member => ({ name: member.serial, value: member.serial })))
        m.redraw()
      })
      .catch(err => {
        if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }); return }
        this.onError(err)
        m.redraw()
      })
  }

  componentView() {
    return m('.row', [
      this.models_.map(config => m('.col-xl-6.mb-4', m(CardForm, {
        model: config,
        name: config.name,
        edit_form: true,
        controls: [
          ...this.controls_,
          {
            class: TextInput,
            attrs: {
              model_prop: 'link_to_access_point_uuid',
              name: 'Точка прохода',
              text: config.link_to_access_point_uuid || '',
              disabled: true
            }
          }
        ],
        deleteDialog: {
          header: 'Удалить устройство?',
          redirect: this.componentPath_
        },
        // redirect: this.componentPath_,
        // dialog_header: 'Удалить устройство?',
        on_deleted: () => { this.models_ = this.models_.filter(item => item.data_.uuid !== config.data_.uuid) }
      }))),
      m('.col-xl-6.mb-4', m(CardForm, {
        model: this.card_,
        name: '',
        edit_form: false,
        controls: this.controls_,
        redirect: this.componentPath_,
        on_created: this.onCreated.bind(this)
      }))
    ]) // row
  }
}
