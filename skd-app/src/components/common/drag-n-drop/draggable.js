/**
 * Common component Draggable
 * @module components/common/drag-n-drop/draggable
 * @see Draggable
 */

import m from 'mithril'
import genUuid from 'uuid/v1'

/**
 * Перетаскиваемый элемент с поддержкой мобильных устройств.
 * На мобильных устройствах поддерживается клик по вложенным focusable элементам, скролл при приближении к границам окна или верхнего overflow элемента (с классом overflow-auto, overflow-auto-x или overflow-auto-y)
 *
 * @class Draggable
 * @alias Draggable
 * */
class Draggable {
  /**
   * @property {*} body                 - mithril компонент, строка или массив из них.
   * @property {string} styleClass      - css классы (через точку).
   * @property {string} cssStyle        - css стили (через точку с запятой).
   * @property {function} onmousedown   - callback на событие mousedown.
   * @property {function} onmouseup     - callback на событие onmouseup.
   * @property {function} ondragend     - callback на событие ondragend.
   */
  constructor() {
    this.uuid_ = genUuid()
    this.handleTouchStart_ = e => { this.onTouchStart(e) }
    this.handleTouchMove_ = e => { this.onTouchMove(e) }
    this.handleTouchEnd_ = e => { this.onTouchEnd(e) }
    this.handleTouchCancel_ = e => { this.onTouchCancel(e) }
    this.draggableClone_ = null
    this.coordinates_ = {
      leftCorrection: 0,
      topCorrection: 0,
      pageHeight: 0,
      pageWidth: 0,
      clientHeight: 0,
      clientWidth: 0,
    }
  }

  oninit(vnode) {
    const attrs = vnode.attrs

    this.onmousedown_ = attrs.onmousedown
    this.onmouseup_ = attrs.onmouseup
    this.ondragend_ = attrs.ondragend
    this.ondrag_ = attrs.ondrag
  }

  onupdate(vnode) {
    const attrs = vnode.attrs

    this.onmousedown_ = attrs.onmousedown
    this.onmouseup_ = attrs.onmouseup
    this.ondragend_ = attrs.ondragend
    this.ondrag_ = attrs.ondrag
  }

  oncreate() {
    const draggable = document.getElementById(this.uuid_)
    draggable.addEventListener('touchstart', this.handleTouchStart_)
    draggable.addEventListener('touchmove', this.handleTouchMove_)
    draggable.addEventListener('touchend', this.handleTouchEnd_)
    draggable.addEventListener('touchcancel', this.handleTouchCancel_)
  }

  onremove() {
    const draggable = document.getElementById(this.uuid_)
    if (draggable) {
      draggable.removeEventListener('touchstart', this.handleTouchStart_)
      draggable.removeEventListener('touchmove', this.handleTouchMove_)
      draggable.removeEventListener('touchend', this.handleTouchEnd_)
      draggable.removeEventListener('touchcancel', this.handleTouchCancel_)
    }
  }

  onTouchStart(e) {
    if (this.onmousedown_) {
      this.onmousedown_(e)
      m.redraw()
    }
  }

  onTouchMove(e) {
    if (e.cancelable) { e.preventDefault() }
    const coordinates = this.coordinates_
    const draggable = e.currentTarget
    const touch = e.targetTouches[0]
    const documentElement = document.documentElement

    if (!this.draggableClone_) {
      this.draggableClone_ = draggable.cloneNode(true)
      const cloneStyle = this.draggableClone_.style
      const box = draggable.getBoundingClientRect()

      coordinates.leftCorrection = touch.clientX - box.left
      coordinates.topCorrection = touch.clientY - box.top

      this.draggableClone_.id = `clone-${this.uuid_}`
      cloneStyle.position = 'absolute'
      cloneStyle.zIndex = 1020
      cloneStyle.opacity = 0.5
      cloneStyle.width = draggable.offsetWidth
      cloneStyle.height = draggable.offsetHeight
      cloneStyle.left = `${touch.pageX - coordinates.leftCorrection}px`
      cloneStyle.top = `${touch.pageY - coordinates.topCorrection}px`

      document.body.append(this.draggableClone_)

      coordinates.pageHeight = Math.max(
        document.body.scrollHeight, documentElement.scrollHeight,
        document.body.offsetHeight, documentElement.offsetHeight,
        document.body.clientHeight, documentElement.clientHeight
      )
      coordinates.pageWidth = Math.max(
        document.body.scrollWidth, documentElement.scrollWidth,
        document.body.offsetWidth, documentElement.offsetWidth,
        document.body.clientWidth, documentElement.clientWidth
      )
      coordinates.clientHeight = Math.max(window.innerHeight, documentElement.clientHeight)
      coordinates.clientWidth = Math.max(window.innerWidth, documentElement.clientWidth)
    }

    this.dragScroll(e)

    const draggableClone = this.draggableClone_
    const cloneStyle = draggableClone.style
    cloneStyle.position = 'absolute'
    cloneStyle.left = `${touch.pageX - coordinates.leftCorrection}px`
    cloneStyle.top = `${touch.pageY - coordinates.topCorrection}px`

    if (this.ondrag_) { this.ondrag_(e) }
  }

  onTouchEnd(e) {
    this.clearState()

    if (!e.target.matches('button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')) {
      if (e.cancelable) { e.preventDefault() }
      const touch = e.changedTouches[0]
      const elemBelow = document.elementFromPoint(touch.clientX, touch.clientY)

      if (elemBelow?.classList.contains('custom-droppable')) {
        const event = new Event(elemBelow.id)
        elemBelow.dispatchEvent(event)
      }
    }

    if (this.onmouseup_) { this.onmouseup_(e) }
    if (this.ondragend_) { this.ondragend_(e) }

    m.redraw()
  }

  onTouchCancel(e) {
    if (e.cancelable) { e.preventDefault() }
    this.clearState()

    if (this.onmouseup_) { this.onmouseup_(e) }
    if (this.ondragend_) { this.ondragend_(e) }
    m.redraw()
  }

  dragScroll(e) {
    const touch = e.targetTouches[0]
    const coordinates = this.coordinates_
    const scrollZonePx = 25
    const elemsBelow = document.elementsFromPoint(touch.clientX, touch.clientY)

    // TODO Исправить баг: если при портретной ориентации завести draggable элемент за правый край, то при перетаскивании вправо будет происходить скрол вверх (без срабатывания логики ниже). WTF???!!
    if (
      window.scrollY + coordinates.clientHeight < coordinates.pageHeight
      && touch.clientY >= (coordinates.clientHeight - scrollZonePx)
      && touch.pageY <= coordinates.pageHeight
    ) {
      // page down
      window.scrollBy(0, (touch.clientY - (coordinates.clientHeight - scrollZonePx)) * 2)
    } else if (window.scrollY > 0 && touch.clientY <= scrollZonePx && touch.pageY >= 0) {
      // page up
      window.scrollBy(0, -Math.abs(scrollZonePx - Math.abs(touch.clientY)) * 2)
    } else if (
      window.scrollX + coordinates.clientWidth < coordinates.pageWidth
      && touch.clientX >= (coordinates.clientWidth - scrollZonePx)
      && touch.clientX <= coordinates.pageWidth
    ) {
      // page right
      window.scrollBy((touch.clientX - (coordinates.clientWidth - scrollZonePx)) * 2, 0)
    } else if (window.scrollX > 0 && touch.clientX <= scrollZonePx && touch.pageX >= 0) {
      // page left
      window.scrollBy(-Math.abs(scrollZonePx - Math.abs(touch.clientX)) * 2, 0)
    } else if (elemsBelow) {
      const cloneIndex = elemsBelow.findIndex(elem => elem.id === `clone-${this.uuid_}`)
      elemsBelow.splice(0, cloneIndex + 1)

      elemsBelow.some(elem => {
        if (this.isOverflown(elem)) {
          const elemBox = elem.getBoundingClientRect()
          // overflown element up
          if (touch.clientY <= elemBox.top + scrollZonePx && touch.clientY > elemBox.top && touch.pageY >= 0) {
            elem.scrollBy(0, -Math.abs(elemBox.top + scrollZonePx - Math.abs(touch.clientY)) * 2)
          }
          // overflown element down
          if (touch.clientY >= elemBox.bottom - scrollZonePx && touch.clientY <= elemBox.bottom && touch.pageY <= coordinates.pageHeight) {
            elem.scrollBy(0, (touch.clientY - (elemBox.bottom - scrollZonePx)) * 2)
          }
          // overflown element left
          if (touch.clientX <= elemBox.left + scrollZonePx && touch.clientX > elemBox.left && touch.pageX >= 0) {
            elem.scrollBy(-Math.abs(elemBox.left + scrollZonePx - touch.clientX) * 2, 0)
          }
          // overflown element right
          if (touch.clientX >= elemBox.right - scrollZonePx && touch.clientX <= elemBox.right && touch.pageX <= coordinates.pageWidth) {
            elem.scrollBy((touch.clientX - (elemBox.right - scrollZonePx)) * 2, 0)
          }
          return true
        }
        return false
      })
    }
  }

  isOverflown(element) {
    const classList = element.classList
    return classList.contains('overflow-auto') || classList.contains('overflow-auto-x') || classList.contains('overflow-auto-y')
  }

  clearState() {
    const coordinates = this.coordinates_

    if (this.draggableClone_) { this.draggableClone_.remove() }
    this.draggableClone_ = null
    coordinates.leftCorrection = 0
    coordinates.topCorrection = 0
    coordinates.pageHeight = 0
    coordinates.pageWidth = 0
    coordinates.clientHeight = 0
    coordinates.clientWidth = 0
  }

  view(vnode) {
    const attrs = vnode.attrs
    return m(`${attrs.styleClass || ''}#${this.uuid_}`, {
      style: attrs.cssStyle,
      draggable: true,
      onmousedown: event => { if (this.onmousedown_) { this.onmousedown_(event) } },
      onmouseup: event => { if (this.onmouseup_) { this.onmouseup_(event) } },
      ondragend: event => { if (this.ondragend_) { this.ondragend_(event) } },
      ondrag: event => { if (this.ondrag_) this.ondrag_(event) }
    }, attrs.body)
  }
}

export default Draggable
