import m from 'mithril'
import BasicComponent from '../common/basic-component'
import CardForm from '../common/card-form'
import BooleanSelect from "../common/controls/boolean-select";
import TextInput from "../common/controls/text-input";
import LinkControl from "../common/controls/link-control";
import CardModel from '../../models/card'

export default class LicensePlateRecognition extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'license_plate_recognition'
    this.componentPath_ = '/skd/license_plate_recognition'
    this.card_ = new CardModel()
    this.controls_ = [
      { class: TextInput, attrs: { model_prop: 'controller', name: 'Описание' } },
      { class: LinkControl, attrs: { model_prop: 'onvif_url', name: 'ONVIF URL', text: 'Не привязан' } },
      { class: BooleanSelect, attrs: { model_prop: 'type', name: 'Тип', true_name: 'RVI', false_name: 'Стандарт ONVIF' } },
    ]
  }

  view() {
    return m('license_plate_recognition', [
      m('#license_plate_recognition_status'),
      m(CardForm, { model: this.card_, name: '#' + this.card_.code, edit_form: true, controls: this.controls_, redirect: '/cards/list' })
    ])
  }
}
