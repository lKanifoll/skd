/**
 * Common component Droppable
 * @module components/common/drag-n-drop/droppable
 * @see Droppable
 */

import m from 'mithril'
import genUuid from 'uuid/v1'

/**
 * Droppable зона.
 *
 * @class Draggable
 * @alias Draggable
 * */
class Droppable {
  /**
   * @property {*} body                 - mithril компонент, строка или массив из них.
   * @property {string} styleClass      - css классы (через точку).
   * @property {string} cssStyle        - css стили (через точку с запятой).
   * @property {function} isValidFunc   - функция проверки на валидность. Если Возвращает true, то фон становится зеленым, если false - красным
   * @property {function} ondragover    - callback на событие ondragover.
   * @property {function} ondrop        - callback на событие ondrop.
   */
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
    if (droppable) droppable.removeEventListener(this.uuid_, this.handleTouchDrop_)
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
