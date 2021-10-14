import m from 'mithril'
import Webcam from 'webcamjs'
import ImageModel from '../models/image'

export default class WebcamComponent {
  constructor(vnode) {
    this.camerasList_ = []
    this.deviceId_ = ''

    this.divWidth_ = 320
    this.divWidth_ = 240

    this.uuid = vnode.attrs.image_uuid
    this.onSnapshot_cb_ = vnode.attrs.on_snapshot_cb || (() => {})
    this.stopCamera_cb_ = vnode.attrs.on_stop_camera_cb || (() => {})
  }

  oncreate() {
    this.getSizeCameraDiv()
    this.startCamera()
  }

  onremove() {
    Webcam.reset()
  }

  getSizeCameraDiv() {
    const bodyWidth = document.documentElement.clientWidth
    const bodyHeight = document.documentElement.clientHeight

    if (bodyWidth > bodyHeight) {
      this.divWidth_ = 320
      this.divHeight_ = 240
    } else {
      this.divWidth_ = 321
      this.divHeight_ = 428
    }
  }

  getAllCameras() {
    this.camerasList_ = []
    navigator.mediaDevices.getUserMedia({ video: true })
      .then((stream) => {
        stream.getTracks().forEach((track) => { if (track.readyState === 'live') { track.stop() } })
        return navigator.mediaDevices.enumerateDevices()
      })
      .then((devices) => {
        devices.forEach((device) => {
          if (device.kind === 'videoinput') {
            this.camerasList_.push(device.deviceId) // save the camera id's in the camera array
          }
        })
        this.deviceId_ = this.camerasList_[0]
      })
  }

  startCamera() {
    if (this.camerasList_.length < 1) {
      this.getAllCameras()
    }

    Webcam.set({
      width: this.divWidth_,
      height: this.divHeight_,
      crop_width: 320,
      crop_height: 240,
      constraints: {
        deviceId: this.deviceId_
      }
    })
    Webcam.attach('#my_camera')
    this.cameraStatus_ = true
  }

  stopCamera() {
    this.stopCamera_cb_()
    this.onremove()
  }

  snapshot() {
    Webcam.snap((photo_url) => { this.onSnapshot_cb_(new ImageModel({ uuid: this.uuid, image_data: photo_url })) })
    this.stopCamera()
  }

  toggleCamera() {
    let deviceIND = this.camerasList_.findIndex(deviceID => deviceID === this.deviceId_)
    deviceIND = deviceIND + 1 < this.camerasList_.length ? deviceIND + 1 : 0
    this.deviceId_ = this.camerasList_[deviceIND]
    Webcam.reset()
    Webcam.set({
      width: this.divWidth_,
      height: this.divHeight_,
      crop_width: 320,
      crop_height: 240,
      constraints: {
        deviceId: this.deviceId_
      }
    })
    Webcam.attach('#my_camera')
  }

  view() {
    return [
      m('.form-row.order-1', [
        m('.col-6', m('button.btn.btn-block.btn-outline-danger', {
          type: 'button',
          onclick: () => { this.stopCamera() }
        }, m('i.fas.fa-power-off'))),
        m('.col-6', m('button.btn.btn-block.btn-outline-secondary', {
          type: 'button',
          onclick: () => { this.toggleCamera() }
        }, m('i.fas.fa-retweet'))),
      ]),
      m('.form-row.order-2', m('.col-12.my-2', m('#my_camera.mx-auto'))),
      m('.form-row.order-3', m('.col-12', m('button.btn.btn-lg.btn-block.btn-outline-success', {
        type: 'button',
        onclick: () => {
          this.snapshot()
        }
      }, m('i.fas.fa-camera')))),
    ]
  }
}
