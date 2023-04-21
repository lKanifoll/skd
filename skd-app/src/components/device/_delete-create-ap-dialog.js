// import m from 'mithril'
// import jquery from 'jquery'
// // import AccessPoints from '../../models/access-point-v2/access-point'
// import ApExtParams from '../../models/access-point/access-points-ext-params'
// import SingleAccessPoint from '../access-point/single-access-point'
// import DoubleAccessPoint from '../access-point/double-access-point'
// import TurnstileAccessPoint from '../access-point/turnstile-access-point'
// import TurnstileWithCardBoxAccessPoint from '../access-point/turnstile-with-card-box-access-point'
// import MantrapAccessPoint from '../access-point/mantrap-access-point'
// import BarrierAccessPoint from '../access-point/barrier-access-point'
// import LiftAccessPoint from '../access-point/lift-access-point'
//
// function getViewClass(point) {
//   switch (point.type) {
//     case 'single': return SingleAccessPoint
//     case 'double': return DoubleAccessPoint
//     case 'turnstile': return TurnstileAccessPoint
//     case 'turnstile_with_card_box': return TurnstileWithCardBoxAccessPoint
//     case 'mantrap': return MantrapAccessPoint
//     case 'barrier': return BarrierAccessPoint
//     case 'lift': return LiftAccessPoint
//     default: return SingleAccessPoint
//   }
// }
//
// export default class _deleteCreateApDialog {
//   constructor() {
//     this.device_ = null
//     this.point_ = null
//     this.readers_ = []
//     this.inputs_ = []
//     this.locks_ = []
//     this.zonesDir_ = []
//     this.buildingsDir_ = []
//     this.apExtParams_ = new ApExtParams()
//     this.onClose_ = (() => {})
//   }
//
//   oninit(vnode) {
//     this.device_ = vnode.attrs.device || {}
//     this.onClose_ = vnode.attrs.on_close || (() => {})
//     this.point_ = AccessPointsFactory.createNew('single')
//
//     this.device_.subdevices.forEach(sub => {
//       switch (sub.type) {
//         case 'reader': this.readers_.push(sub); break
//         case 'input': this.inputs_.push(sub); break
//         case 'lock': this.locks_.push(sub); break
//         default: break
//       }
//     })
//
//     this.setupSingle()
//   }
//
//   onupdate(vnode) {
//     const device = vnode.attrs.device || {}
//     this.onClose_ = vnode.attrs.on_close || (() => {})
//     if (this.device_.uuid !== device.uuid) {
//       this.oninit(vnode)
//       m.redraw()
//     }
//   }
//
//   oncreate() {
//     const element = jquery(`#${this.device_.uuid}_create_ap_dialog`)
//     element.modal('show')
//     element.on('hidden.bs.modal', () => this.onClose_())
//   }
//
//   findSubdevice(subs, addr1, addr2) {
//     let sub = subs.find(reader => reader.address === addr1)
//     if (sub && addr2) { if (sub.access_point) { sub = subs.find(reader => reader.address === addr2) } }
//     return sub && !sub.access_point ? sub.id : ''
//   }
//
//   setupSingle() {
//     this.point_.reader = this.findSubdevice(this.readers_, '/reader/0', '/reader/1')
//     this.point_.button = this.findSubdevice(this.inputs_, '/input/1', '/input/4')
//     this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
//     this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
//   }
//
//   setupLift() {
//     this.point_.reader = this.findSubdevice(this.readers_, '/reader/0', '/reader/1')
//     this.point_.button = this.findSubdevice(this.inputs_, '/input/1', '/input/4')
//     this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
//     this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
//   }
//
//   setupDouble() {
//     this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
//     this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
//     this.point_.lock = this.findSubdevice(this.locks_, '/output/0', '/output/1')
//     this.point_.open_sensor = this.findSubdevice(this.inputs_, '/input/2', '/input/5')
//   }
//
//   setupTurnstile() {
//     this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
//     this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
//     this.point_.side_a_lock = this.findSubdevice(this.locks_, '/output/0')
//     this.point_.side_b_lock = this.findSubdevice(this.locks_, '/output/1')
//     this.point_.side_a_open_sensor = this.findSubdevice(this.inputs_, '/input/2')
//     this.point_.side_b_open_sensor = this.findSubdevice(this.inputs_, '/input/5')
//   }
//
//   setupMantrap() {
//     this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
//     this.point_.side_b_inner = this.findSubdevice(this.readers_, '/reader/2')
//     this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
//     this.point_.side_a_lock = this.findSubdevice(this.locks_, '/output/0')
//     this.point_.side_b_lock = this.findSubdevice(this.locks_, '/output/1')
//     this.point_.side_a_open_sensor = this.findSubdevice(this.inputs_, '/input/2')
//     this.point_.side_inner_sensor = this.findSubdevice(this.inputs_, '/input/6')
//     this.point_.side_b_open_sensor = this.findSubdevice(this.inputs_, '/input/5')
//   }
//
//   setupBarrier() {
//     this.point_.side_a_reader = this.findSubdevice(this.readers_, '/reader/0')
//     this.point_.side_b_reader = this.findSubdevice(this.readers_, '/reader/1')
//     this.point_.up_lock = this.findSubdevice(this.locks_, '/output/0')
//     this.point_.down_lock = this.findSubdevice(this.locks_, '/output/1')
//     this.point_.side_a_sensor = this.findSubdevice(this.inputs_, '/input/2')
//     this.point_.side_b_sensor = this.findSubdevice(this.inputs_, '/input/5')
//   }
//
//   onTypeChanged(type) {
//     this.point_ = AccessPointsFactory.createNew(type)
//
//     switch (type) {
//       case 'single': this.setupSingle(); break
//       case 'lift': this.setupLift(); break
//       case 'double': this.setupDouble(); break
//       case 'turnstile':
//       case 'turnstile_with_card_box': this.setupTurnstile(); break
//       case 'mantrap': this.setupMantrap(); break
//       case 'barrier': this.setupBarrier(); break
//       default: break
//     }
//   }
//
//   view() {
//     return m('.modal', { tabindex: -1, role: 'dialog', id: `${this.device_.uuid}_create_ap_dialog` }, [
//       m('.modal-dialog.modal-lg', { role: 'document' }, [
//         m('.modal-content', [
//           m('.modal-header', [
//             m('h5.modal-title', `Точка прохода на основе устройства ${this.device_.name}`),
//             m('button.close', { type: 'button', 'data-dismiss': 'modal' }, m('span', { 'aria-hidden': 'true' }, m('i.fas.fa-times')))
//           ]),
//           m('.modal-body', m(getViewClass(this.point_), {
//             access_point: this.point_,
//             readers: this.readers_,
//             inputs: this.inputs_,
//             locks: this.locks_,
//             zones_dir: this.zonesDir_,
//             buildings_dir: this.buildingsDir_,
//             ext_params: this.apExtParams_,
//             controllers: [this.device_.controller],
//             on_created_cb: () => { this.onClose_(this.point_); jquery(`#${this.device_.uuid}_create_ap_dialog`).modal('hide') },
//             on_type_changed: this.onTypeChanged.bind(this)
//           })) // modal-body
//         ]) // modal-content
//       ]) // modal-dialog
//     ]) // modal
//   }
// }
