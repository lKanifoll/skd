import m from 'mithril'
import BasicControl from './basic-control'

export default class LinkControl extends BasicControl {
  constructor() {
    super()
  }

  view(vnode) {
    this.oninit(vnode)
    return m('.input-group', [
      m('.input-group-prepend', m('span.input-group-text', this.opt_.name)),
      this.opt_.link ?
        m(`a.form-control[href=${this.opt_.link}]`, { oncreate: m.route.link }, this.opt_.text):
        m('input.form-control', { type: 'text', disabled: true }, this.opt_.text)
    ])
  }
}
