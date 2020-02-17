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
    this.skipAnimation_ = vnode.attrs.skipAnimation
    this.load(vnode.attrs.employee)

    console.log('floating-image')
    console.log(this.skipAnimation_)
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
          this.src_ = img.src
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
      m('img', { src: this.src_, style: this.skipAnimation_ ? '' : 'animation: image-float .25s ease-in-out 1;' })
    ]
  }
}
