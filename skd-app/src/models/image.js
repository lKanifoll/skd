'use strict'
import m from 'mithril'

export default class ImageModel {
  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({ method: 'GET', url: `/api/v1/images/${uuid}` })
        .then(image => {
          resolve(new ImageModel(image))
        })
        .catch(err => {
          reject(err)
        })
    })
  }

  constructor(data) {
    this.data_ = data
  }

  get uuid() { return this.data_.uuid }

  get image_data() { return this.data_.image_data }

  create() {
    m.request({ method: 'POST', url: '/api/v1/images', data: this.data_ })
  }

  save() {
    m.request({ method: 'PUT', url: `/api/v1/images/${this.uuid}` })
  }

  delete() {
    m.request({ method: 'DELETE', url: `/api/v1/images/${this.uuid}` })
  }
}
