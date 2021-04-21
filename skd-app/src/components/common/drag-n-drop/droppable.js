import m from 'mithril'
import genUuid from 'uuid/v1'

class Droppable {
  constructor() {
    this.uuid_ = genUuid()
    this.handleTouchDrop_ = e => { this.onTouchDrop(e) }
  }

  oninit(vnode) {
    const attrs = vnode.attrs
    this.ondragover_ = attrs.ondragover
    this.ondrop_ = attrs.ondrop
    this.isValidFunc_ = attrs.isValidFunc
  }

  onupdate(vnode) {
    const attrs = vnode.attrs

    this.ondragover_ = attrs.ondragover
    this.ondrop_ = attrs.ondrop
    this.isValidFunc_ = attrs.isValidFunc
  }

  oncreate() {
    const droppable = document.getElementById(this.uuid_)
    droppable.addEventListener(this.uuid_, this.handleTouchDrop_)
  }

  onremove() {
    const droppable = document.getElementById(this.uuid_)
    droppable.removeEventListener(this.uuid_, this.handleTouchDrop_)
  }

  onTouchDrop(e) {
    if (this.ondrop_) { this.ondrop_(e); m.redraw() }
  }

  view(vnode) {
    const attrs = vnode.attrs
    const dashedBorderStyle = 'border: 4px dashed rgb(108,117,125, .4);'
    let style = ''

    style += dashedBorderStyle
    if (attrs.cssStyle) { style += attrs.cssStyle } else
    if (this.isValidFunc_ && attrs.showValid) {
      style += this.isValidFunc_()
        ? 'background-color:#c3e6cb;'
        : 'background-color:#f1b0b7;'
    }

    return m(`.custom-droppable${attrs.styleClass || '.d-flex.flex-column'}`, {
      id: this.uuid_,
      style,
      ondragover: event => { event.preventDefault(); if (this.ondragover_) { this.ondragover_(event) } },
      ondrop: event => { if (this.ondrop_) { this.ondrop_(event) } }
    }, attrs.body)
  }
}

export default Droppable
