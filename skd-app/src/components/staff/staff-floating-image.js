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
  }

  oncreate(vnode) {
    this.load(vnode.attrs.employee)
  }

  onupdate(vnode) {
    if (this.employee_ !== vnode.attrs.employee) {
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
          this.image_ = m('img', { src: canvas.toDataURL(), style: 'animation: image-float 1s 1;' }),
          m.redraw()
        }
      })
      .catch(_err => {
        this.loading_ = false
        this.image_ = m('img', { src: NoPhotoImage, style: 'animation: image-float 1s 1;' }),
        m.redraw()
      })
  }

  view() {
    return [
      this.loading_ ? m('.spinner-border.spinner-border-lg.text-dark') : this.image_,
      m('canvas#staff_floating_image_canvas_' + this.id_, { width: 320, height: 240, style: 'display: none' })
    ]
  }
}
