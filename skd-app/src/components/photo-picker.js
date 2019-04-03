'use strict'
import m from 'mithril'
import ImageModel from '../models/image'

export default class PhotoPicker {
  constructor(vnode) {
    this.photo_ = vnode.attrs.photo || null
    this.uuid = vnode.attrs.image_uuid
    this.onPhoto_ = vnode.attrs.on_photo_cb || (() => {})
    this.onClear_ = vnode.attrs.on_clear_cb || (() => {})
  }

  set error(message) {
    m.render(document.getElementById('photo_status_container'), m('.alert.alert-danger', { role: 'alert' }, message))
  }

  createWebcamView() {
    return [
      m('.d-flex.justify-content-center', [
        m('video#webcam.mb-1.ml-1.mr-1', { autoplay: true, width: '320px', height: '240px', style: 'display: block' }, 'Видео недоступно'),
      ]),
      m('#photo_btn.d-flex.justify-content-center', [
        m('button.btn.btn-outline-dark.btn-block', { onclick: () => { this.takePhoto() }, style: 'width: 320px' }, m('i.fa.fa-camera'))
      ])
    ]
  }

  oncreate() {
    this.setupWebcam()
    if (this.photo_ !== null) {
      const canvas = document.querySelector('canvas')
      const ctx = canvas.getContext('2d')
      const image = new Image;
      image.onload = () => {
        ctx.drawImage(image, 0, 0, 320, 240)
        document.getElementById('photo').setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))
      }
      image.src = this.photo_.image_data

      const container = document.getElementById('photo_container')
      m.render(container, null)
      document.getElementById('retake_btn').removeAttribute('style')
    }
  }

  takePhoto() {
    const canvas = document.querySelector('canvas')
    const ctx = canvas.getContext('2d')
    ctx.drawImage(document.getElementById('webcam'), 0, 0, 320, 240)
    const photo = document.getElementById('photo')
    photo.setAttribute('src', canvas.toDataURL('image/jpeg', 0.7))
    photo.removeAttribute('style')

    const container = document.getElementById('photo_container')
    m.render(container, null)
    document.getElementById('retake_btn').removeAttribute('style')

    this.photo_ = new ImageModel({ uuid: this.uuid, image_data: canvas.toDataURL('image/jpeg', 0.7) })
    this.onPhoto_(this.photo_)
  }

  clearPhoto() {
    this.photo_ = null
    document.getElementById('photo').removeAttribute('src')
    document.getElementById('retake_btn').setAttribute('style', 'display: none')
    document.getElementById('photo').setAttribute('style', 'display: none')
    const container = document.getElementById('photo_container')
    m.render(container, this.createWebcamView())
    this.setupWebcam()
    this.onClear_()
  }

  setupWebcam() {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        const video = document.querySelector('video')
        if (video) { video.srcObject = stream }
      })
      .catch(err => {
        this.error = `Ошибка просмотра веб камеры: ${err.message}`
      })
  }

  view() {
    return m('photo_picker.mb-2', [
      m('#photo_status_container'),
      m('#photo_container', [
        this.createWebcamView()
      ]),
      m('img#photo.mb-1'),
      m('#retake_btn', { style: 'display: none' }, [
        m('button.btn.btn-outline-dark.btn-block.mx-auto', { onclick: () => { this.clearPhoto() }, style: 'width: 320px' }, m('i.fa.fa-repeat'))
      ]),
      m("canvas", { width: 320, height: 240, style: 'display: none' }),
    ])
  }
}
