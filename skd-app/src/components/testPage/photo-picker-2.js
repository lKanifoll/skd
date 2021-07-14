import m from 'mithril'
import WebcamComponent from './webcam-container'
import NoPhotoImage from '../../../images/no-photo.jpg'

export default class componentPhotoPicker {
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

  takePhoto() {
    this.onPhoto_(this.photo_)
  }

  blockPhoto() {
    return [
      m('.form-row', m('.col-12', m('button.btn.btn-block.btn-outline-secondary', { disabled: true }, 'clear photo'))),
      m('.form-row', m('.col-12.my-2', m('#photo.mx-auto', m('img', { src: (this.photo_ && this.photo_.image_data) ? this.photo_.image_data : NoPhotoImage })))),
      m('.form-row', m('.col-12', m('button.btn.btn-block.btn-outline-secondary', {
        onclick: () => { this.cameraStatus_ = true }
      }, m('i.fas.fa-camera'))))
    ]
  }

  view() {
    return this.cameraStatus_
      ? m(WebcamComponent, {
        image_uuid: this.uuid,
        on_stop_camera_cb: () => { this.cameraStatus_ = false },
        on_snapshot_cb: photo_url => {
          this.photo_ = photo_url
          this.updatePhoto_ = true
        },
      })
      : this.blockPhoto()
  }
}
