import m from 'mithril'
import genUuid from 'uuid/v1'

class Draggable {
  constructor() {
    this.uuid_ = genUuid()
    this.handleTouchStart_ = e => { this.onTouchStart(e) }
    this.handleTouchMove_ = e => { this.onTouchMove(e) }
    this.handleTouchEnd_ = e => { this.onTouchEnd(e) }
    this.handleTouchCancel_ = e => { this.onTouchCancel(e) }
    this.draggableClone_ = null
  }

  oninit(vnode) {
    const attrs = vnode.attrs

    this.onmousedown_ = attrs.onmousedown
    this.onmouseup_ = attrs.onmouseup
    this.ondragend_ = attrs.ondragend
  }

  onupdate(vnode) {
    const attrs = vnode.attrs

    this.onmousedown_ = attrs.onmousedown
    this.onmouseup_ = attrs.onmouseup
    this.ondragend_ = attrs.ondragend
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
    draggable.removeEventListener('touchstart', this.handleTouchStart_)
    draggable.removeEventListener('touchmove', this.handleTouchMove_)
    draggable.removeEventListener('touchend', this.handleTouchEnd_)
    draggable.removeEventListener('touchcancel', this.handleTouchCancel_)
  }

  onTouchStart(e) {
    if (this.onmousedown_) {
      this.onmousedown_(e)
      m.redraw()
    }
  }

  onTouchMove(e) {
    if (e.cancelable) { e.preventDefault() }
    const draggable = e.currentTarget
    const touch = e.targetTouches[0]

    if (!this.draggableClone_) {
      this.draggableClone_ = draggable.cloneNode(true)
      const cloneStyle = this.draggableClone_.style
      cloneStyle.position = 'absolute'
      cloneStyle.zIndex = 1000
      cloneStyle.opacity = 0.5
      cloneStyle.width = draggable.offsetWidth
      cloneStyle.height = draggable.offsetHeight
      cloneStyle.top = `${touch.pageY - draggable.offsetHeight / 2}px`
      cloneStyle.left = `${touch.pageX - draggable.offsetWidth / 2}px`
      document.body.append(this.draggableClone_)
    }
    const draggableClone = this.draggableClone_
    const cloneStyle = draggableClone.style

    cloneStyle.position = 'absolute'
    cloneStyle.top = `${touch.pageY - draggableClone.offsetHeight / 2}px`
    cloneStyle.left = `${touch.pageX - draggableClone.offsetWidth / 2}px`
  }

  onTouchEnd(e) {
    if (e.cancelable) { e.preventDefault() }

    if (this.draggableClone_) { this.draggableClone_.remove() }
    this.draggableClone_ = null

    const touch = e.changedTouches[0]
    const elemBelow = document.elementFromPoint(touch.clientX, touch.clientY)

    if (elemBelow.classList.contains('custom-droppable')) {
      const event = new Event(elemBelow.id)
      elemBelow.dispatchEvent(event)
    }

    if (this.onmouseup_) { this.onmouseup_(e) }
    if (this.ondragend_) { this.ondragend_(e) }
    m.redraw()
  }

  onTouchCancel(e) {
    if (e.cancelable) { e.preventDefault() }

    if (this.draggableClone_) { this.draggableClone_.remove() }
    this.draggableClone_ = null

    if (this.onmouseup_) { this.onmouseup_(e) }
    if (this.ondragend_) { this.ondragend_(e) }
    m.redraw()
  }

  view(vnode) {
    const attrs = vnode.attrs
    return m(`${attrs.styleClass || ''}#${this.uuid_}`, {
      style: attrs.cssStyle,
      draggable: true,
      onmousedown: event => { if (this.onmousedown_) { this.onmousedown_(event) } },
      onmouseup: event => { if (this.onmouseup_) { this.onmouseup_(event) } },
      ondragend: event => { if (this.ondragend_) { this.ondragend_(event) } },
    }, attrs.body)
  }
}

export default Draggable
