import m from 'mithril'
import WebcamComponent from './component-webcam'
import ImageModel from '../models/image'
import NoPhotoImage from '../../images/no-photo.jpg'
import PhotoCanvas from './canvas-photo'
import Localized from '../models/localiztion'

export default class ComponentPhotoPicker {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.cameraStatus_ = false

    this.photo_ = vnode.attrs.photo || null
    this.updatePhoto_ = false
    this.uuid = vnode.attrs.image_uuid
    this.onPhoto_ = vnode.attrs.on_photo_cb || (() => {})
    this.onClear_ = vnode.attrs.on_clear_cb || (() => {})

    this.fallBackPhoto_ = vnode.attrs.photo || null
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

  onClearPhoto() {
    this.photo_ = null
    this.onClear_()
  }

  takePhoto(img_source) {
    m.mount(document.getElementById('canvasBlock'), {
      view: () => m(PhotoCanvas, {
        source: img_source,
        on_return_cb: (imgBase64) => {
          const photo = document.getElementById('photo')
          photo.setAttribute('src', imgBase64)
          photo.removeAttribute('style')
          this.photo_ = new ImageModel({ uuid: this.uuid, image_data: imgBase64 })
          this.fallBackPhoto_ = this.photo_
          this.onPhoto_(this.photo_)
        }
      })
    })
  }

  onLoadFromFile(files) {
    if (files.length) {
      // this.clearStatus()
      const reader = new FileReader()
      reader.onload = event => {
        const image = new Image()
        image.onload = () => this.takePhoto(image)
        image.src = event.target.result
        m.render(document.getElementById('photo_input_label'), files[0].name)
      }
      reader.onerror = err => {
        this.error = err.type
        reader.abort()
      }
      reader.readAsDataURL(files[0])
    }
  }

  blockPhoto() {
    return [
      m('.form-row', m('.col-12', m('button.btn.btn-block', {
        class: (!this.photo_ || !this.photo_.image_data) ? 'btn-outline-secondary' : 'btn-outline-danger',
        disabled: (!this.photo_ || !this.photo_.image_data),
        onclick: () => this.onClearPhoto()
      }, m('i.fas.fa-trash-alt')))),
      m('.form-row', m('.col-12.my-2', m('#photo.mx-auto', m('img', { src: (this.photo_ && this.photo_.image_data) ? this.photo_.image_data : NoPhotoImage })))),
      m('.form-row', m('.col-12', m('button.btn.btn-block.btn-outline-secondary', {
        onclick: () => { this.cameraStatus_ = true }
      }, m('i.fas.fa-camera')))),

      // Load photo from file
      m('.custom-file.text-left.mt-2', [
        m('input#photo_from_file.custom-file-input', {
          type: 'file',
          accept: 'image/*',
          onchange: m.withAttr('files', files => { this.onLoadFromFile(files) })
        }),
        m('label.custom-file-label#photo_input_label', { for: 'photo_from_file' }, this.localized_.directoryUploadFromFile)
      ]),
      m('#canvasBlock.d-none')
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
