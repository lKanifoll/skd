'use strict'
import m from 'mithril'
import NoPhotoImage from '../../../images/no-photo.jpg'
import ImageModel from '../../models/image'
import genUuid from 'uuid/v1'

export default class StaffFloatingImage {
  constructor() {
    this.employee_ = null
    this.image_ = null
    this.id_ = genUuid()
    this.image_ = null
    this.src_ = undefined
    this.skipAnimation_ = false
  }

  oncreate(vnode) {
    this.skipAnimation_ = false
    this.load(vnode.attrs.employee)
  }

  onupdate(vnode) {
    if (this.employee_ !== vnode.attrs.employee) {
      this.skipAnimation_ = false
      this.load(vnode.attrs.employee)
    }
  }

  load(employee) {
    this.employee_ = employee
    if (!this.employee_.uuid) { return }

    this.loading_ = true
    ImageModel.load(this.employee_.uuid)
      .then(image => {
        const img = new Image()
        img.src = image.image_data
        img.onload = () => {
          this.loading_ = false
          const canvas = document.getElementById('staff_floating_image_canvas_' + this.id_)
          if (!canvas) { return m.redraw() }
          canvas.getContext('2d').drawImage(img, 0, 0, 320, 240)
          this.src_ = canvas.toDataURL()
          m.redraw()
        }
      })
      .catch(() => {
        this.loading_ = false
        this.src_ = NoPhotoImage
        m.redraw()
      })
  }

  view() {
    if (this.src_) { window.setImmediate(() => this.skipAnimation_ = true)  }
    return [
      this.loading_ ? m('.spinner-border.spinner-border-lg.text-dark') :
      m('img', { src: this.src_, style: this.skipAnimation_ ? '' : 'animation: image-float 1s 1;' }),
      m('canvas#staff_floating_image_canvas_' + this.id_, { width: 320, height: 240, style: 'display: none' })
    ]
  }
}
