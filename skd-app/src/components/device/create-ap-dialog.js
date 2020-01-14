import m from 'mithril'
import jquery from 'jquery'
import AccessPointsFactory from '../../models/access-point/access-points-factory'
import ApExtParams from '../../models/access-point/access-points-ext-params'
import AbstractAccessPoint from '../access-point/abstract-access-point'
import SingleAccessPoint from '../access-point/single-access-point'
import DoubleAccessPoint from '../access-point/double-access-point'
import TurnstileAccessPoint from '../access-point/turnstile-access-point'
import TurnstileWithCardBoxAccessPoint from '../access-point/turnstile-with-card-box-access-point'

function getViewClass(point) {
  switch (point.type) {
    case 'single': return SingleAccessPoint
    case 'double': return DoubleAccessPoint
    case 'turnstile': return TurnstileAccessPoint
    case 'turnstile_with_card_box': return TurnstileWithCardBoxAccessPoint
    default: return AbstractAccessPoint
  }
}

export default class CreateApDialog {
  constructor() {
    this.device_ = null
    this.point_ = null
    this.readers_ = []
    this.inputs_ = []
    this.locks_ = []
    this.zonesDir_ = []
    this.buildingsDir_ = []
    this.apExtParams_ = new ApExtParams()
  }

  oninit(vnode) {
    this.device_ = vnode.attrs.device || {}
    this.point_ = AccessPointsFactory.createNew('single')

    this.device_.subdevices.forEach(sub => {
      switch (sub.type) {
        case 'reader': this.readers_.push(sub); break
        case 'input': this.inputs_.push(sub); break
        case 'lock': this.locks_.push(sub); break
      }
    })

    this.point_.reader = this.readers_.length ? this.readers_[0].id : ''
    this.point_.lock = this.locks_.length ? this.locks_[0].id : ''
    // this.point_
  }

  oncreate() {
    jquery(`#${this.device_.uuid}_create_ap_dialog`).modal('show')
  }

  setupSingle() {

  }

  setupDouble() {

  }

  setupTurnstile() {

  }

  onTypeChanged(type) {
    this.point_ = AccessPointsFactory.createNew(type)
  }

  view() {
    return m('.modal', { tabindex: -1, role: 'dialog', id: `${this.device_.uuid}_create_ap_dialog` }, [
      m('.modal-dialog.modal-lg', { role: 'document' }, [
        m('.modal-content', [
          m('.modal-header', [
            m('h5.modal-title', 'Точка прохода на основе устройства ' + this.device_.name),
            m('button.close', { type: 'button', 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
          ]),
          m('.modal-body', m(getViewClass(this.point_), {
            access_point: this.point_,
            readers: this.readers_,
            inputs: this.inputs_,
            locks: this.locks_,
            zones_dir: this.zonesDir_,
            buildings_dir: this.buildingsDir_,
            ext_params: this.apExtParams_,
            controllers: [this.device_.controller],
            on_created_cb: () => { jquery(`#${this.device_.uuid}_create_ap_dialog`).modal('hide') },
            on_type_changed: this.onTypeChanged.bind(this)
          })) // modal-body
        ]) // modal-content
      ]) // modal-dialog
    ]) // modal
  }
}
