import m from 'mithril'
import BasicControl from './basic-control'

/**
 * Simple checkbox
 * @class Checkbox
 * @extends BasicControl
 * @alias Checkbox
 * */
class Checkbox extends BasicControl {
  view(vnode) {
    super.oninit(vnode)

    return m('label.checklist-item.d-flex.p-1', [
      m('.checkbox-wrapper.p-1', m('input', {
        type: 'checkbox',
        value: this.opt_.model[this.opt_.model_prop],
        checked: this.opt_.model[this.opt_.model_prop],
        onchange: (e) => { this.opt_.model[this.opt_.model_prop] = e.target.checked },
      })),
      m('.text-wrapper.p-1', {
      }, this.opt_.label)])
  }
}

export default Checkbox
