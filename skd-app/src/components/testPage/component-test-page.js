import m from 'mithril'
// import { v1 as genUuid } from 'uuid'
import WebcamComponent from './webcam-container'
// import ImageModel from '../../models/image'
import NoPhotoImage from '../../../images/no-photo.jpg'

export default class componentTestPage {
  constructor(vnode) {
    this.cameraStatus_ = false

    this.photo_ = vnode.attrs.photo || null
    this.updatePhoto_ = false
    this.uuid = vnode.attrs.image_uuid
    this.onPhoto_ = vnode.attrs.on_photo_cb || (() => {})
    this.onClear_ = vnode.attrs.on_clear_cb || (() => {})

    this.fallBackPhoto_ = vnode.attrs.photo || null
  }

  oninit() {
  }

  oncreate() {
  }

  onupdate() {
    if (this.updatePhoto_) {
      this.onPhoto_(this.photo_)
      this.updatePhoto_ = false
    }
  }

  onremove() {
    this.cameraStatus_ = false
  }

  blockPhoto() {
    return [
      m('.form-row', m('.col-12', m('button.btn.btn-block.btn-outline-secondary', 'clear photo'))),
      m('.form-row', m('.col-12.my-2', m('#photo.mx-auto', m('img', { src: this.photo_ || NoPhotoImage })))),
      m('.form-row', m('.col-12', m('button.btn.btn-block.btn-outline-secondary', {
        onclick: () => { this.cameraStatus_ = true }
      }, 'start camera')))
    ]
  }

  view() {
    return this.cameraStatus_
      ? m(WebcamComponent, {
        on_stop_camera_cb: () => { this.cameraStatus_ = false },
        on_snapshot_cb: photo_url => {
          this.photo_ = photo_url
          this.updatePhoto_ = true
        },
      })
      : this.blockPhoto()
  }
}
