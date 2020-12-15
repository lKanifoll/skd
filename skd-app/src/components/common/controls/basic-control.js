import m from 'mithril'

export default class BasicControl {
  constructor() {
    this.opt_ = {}
  }

  oninit(vnode) {
    this.opt_ = vnode.attrs
    // this.init(vnode)
  }

  init(vnode) {
    this.opt_ = vnode.attrs
  }

  oncreate() {
  }

  onupdate() {
  }

  isInputValid() { return true }

  inputView() {

  }

  view(vnode) {
    this.oninit(vnode)
    // this.init(vnode)
    return m('.input-group', { class: this.opt_.css_class }, [
      this.inputView(),
      m('.invalid-feedback', this.opt_.invalid_feedback)
    ]) // input-group
  }
}
