import m from 'mithril'
import BasicControl from './basic-control'
import ExpireTimePicker from '../../date-time/expire-time-picker'

export default class ExpireInput extends BasicControl {
  constructor() {
    super()
  }

  onInput(expire) {
    this.opt_.model[this.opt_.model_prop] = expire
  }

  view(vnode) {
    super.oninit(vnode)

    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),
      m(ExpireTimePicker, { expire: this.opt_.model[this.opt_.model_prop], on_input_cb: this.onInput.bind(this) })
    ])
  }
}
