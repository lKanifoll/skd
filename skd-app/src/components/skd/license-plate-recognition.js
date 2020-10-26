import m from 'mithril'
// import AuthService from "../../services/auth";
// import Util from "../../util";
import BasicComponent from '../common/basic-component'


export default class LicensePlateRecognition extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'license_plate_recognition'
    this.componentPath_ = '/skd/license_plate_recognition'
  }

  view() {
    return m('license_plate_recognition', [
      m('#license_plate_recognition_status'),

      m('div.bg-light.p-3.row', [
        m('div.col', [
          m('button.btn.btn-outline-dark.col.mb-4', {
            type: 'button',
            // onclick: this.onImport.bind(this),
            // disabled: this.waiting_
          }, 'Импорт'),
          m('button.btn.btn-outline-dark.col', {
            type: 'button',
            // onclick: this.onExport.bind(this),
            // disabled: this.waiting_
          }, 'Экспорт')
        ])
      ])
    ])
  }
}
