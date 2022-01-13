import m from 'mithril'
import { v1 as genUuid } from 'uuid'
import ImageModel from '../models/image'
import NoPhotoImage from '../../images/no-photo.jpg'
import Localized from '../models/localiztion'

const WIDTH = 320
const HEIGHT = 240

function drawImageProp(ctx, image) {
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  if (image.width <= WIDTH && image.height <= HEIGHT) { ctx.drawImage(image, 0, 0, WIDTH, HEIGHT); return }

  let x = 0
  let y = 0
  let width = WIDTH
  let height = HEIGHT
  if (image.width / WIDTH >= image.height / HEIGHT) {
    height = (image.height * WIDTH) / image.width
    y = (HEIGHT - height) / 2
  } else {
    width = (image.width * HEIGHT) / image.height
    x = (WIDTH - width) / 2
  }

  ctx.drawImage(image, 0, 0, image.width, image.height, x, y, width, height)
}

export default class PhotoPicker {
  constructor(vnode) {
    this.localized_ = new Localized()
    this.photo_ = vnode.attrs.photo || null
    this.uuid = vnode.attrs.image_uuid
    this.onPhoto_ = vnode.attrs.on_photo_cb || (() => {})
    this.onClear_ = vnode.attrs.on_clear_cb || (() => {})

    this.fallBackPhoto_ = vnode.attrs.photo || null

    this.tracks_ = []
    this.removed_ = false
  }

  clearStatus() {
    m.render(document.getElementById('photo_status_container'), null)
  }

  set error(message) {
    const e = document.getElementById('photo_status_container')
    m.render(e, null)
    m.render(document.getElementById('photo_status_container'), m('.alert.alert-danger.alert-dismissable.fade.show', { role: 'alert' }, [
      message,
      m('button.close', { type: 'button', 'data-dismiss': 'alert' }, m('i.fa.fa-times'))
    ]))
  }

  createWebcamView() {
    return [
      m('.d-flex.justify-content-center', [
        m('video#webcam_view.mb-1.ml-1.mr-1', {
          autoplay: true,
          width: '320px',
          height: '240px',
          style: 'display: block'
        }, 'Видео недоступно'),
      ]),
      m('#photo_btn.d-flex.justify-content-center.mb-2', [
        m('button.btn.btn-outline-dark.btn-block', {
          type: 'button',
          onclick: () => { this.takePhoto(document.getElementById('webcam_view')) },
          style: 'width: 320px'
        }, m('i.fa.fa-camera'))
      ])
    ]
  }

  oncreate() {
    if (this.photo_ !== null) {
      this.showPhoto(this.photo_)
    } else {
      this.setupWebcam()
    }
    this.removed_ = false
  }

  onremove() {
    this.tracks_.forEach(track => track.stop())
    this.tracks_ = []
    this.removed_ = true
  }

  showPhoto(photo) {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    const image = new Image()
    image.onload = () => {
      drawImageProp(ctx, image)
      const img = document.getElementById('photo')
      img.setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))
      img.removeAttribute('style')
    }
    image.src = photo.image_data

    const container = document.getElementById('photo_container')
    m.render(container, null)
    document.getElementById('retake_btn').removeAttribute('style')
  }

  takePhoto(source) {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    drawImageProp(ctx, source)
    const photo = document.getElementById('photo')
    photo.setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))
    photo.removeAttribute('style')

    const container = document.getElementById('photo_container')
    m.render(container, null)
    document.getElementById('retake_btn').removeAttribute('style')

    this.photo_ = new ImageModel({ uuid: this.uuid, image_data: canvas.toDataURL('image/jpeg', 0.7) })
    this.fallBackPhoto_ = this.photo_
    this.onPhoto_(this.photo_)
  }

  onClearPhoto() {
    this.photo_ = null
    document.getElementById('photo').removeAttribute('src')
    document.getElementById('retake_btn').setAttribute('style', 'display: none')
    document.getElementById('photo').setAttribute('style', 'display: none')
    const container = document.getElementById('photo_container')
    m.render(container, this.createWebcamView())
    this.setupWebcam()
    this.onClear_()
  }

  onLoadFromFile(files) {
    if (files.length) {
      this.clearStatus()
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

  setupWebcam() {
    this.clearStatus()
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        const video = document.getElementById('webcam_view')
        if (video) { video.srcObject = stream }
        if (this.removed_) { stream.getTracks().forEach(track => track.stop()) } else { this.tracks_ = stream.getTracks().slice(0) }
      })
      .catch(() => {
        this.error = 'Ошибка просмотра веб-камеры'

        if (this.fallBackPhoto_ === null) {
          const photo = document.getElementById('photo')
          if (!photo) { return }
          photo.setAttribute('src', NoPhotoImage)
          photo.removeAttribute('style')

          const container = document.getElementById('photo_container')
          if (!container) { return }
          m.render(container, null)
          document.getElementById('retake_btn').removeAttribute('style')
        } else {
          this.showPhoto(this.fallBackPhoto_)
          this.onPhoto_(this.fallBackPhoto_)
        }
      })
  }

  view() {
    return m(`photo_picker.mb-4#${genUuid()}`, [
      m('#photo_status_container'),
      m('#photo_container', [
        this.createWebcamView()
      ]),
      m('img#photo.mb-1.img-fluid'),
      m('#retake_btn.mb-2', { style: 'display: none' }, [
        m('button.btn.btn-outline-dark.btn-block.mx-auto', {
          type: 'button',
          onclick: () => { this.onClearPhoto() },
        }, m('i.fas.fa-redo'))
      ]),

      // Load photo from file
      m('.custom-file.text-left', [
        m('input#photo_from_file.custom-file-input', {
          type: 'file',
          accept: 'image/*',
          onchange: m.withAttr('files', files => { this.onLoadFromFile(files) })
        }),
        m('label.custom-file-label#photo_input_label', { for: 'photo_from_file' }, this.localized_.directoryUploadFromFile)
      ]),
      m('canvas', { width: 320, height: 240, style: 'display: none' }),
    ])
  }
}
