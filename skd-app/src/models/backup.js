import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'

class BackupModel {
  static getCalculation(options) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/backup/calculation',
        data: options,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getMaxPackSize() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/backup/pack_size',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static notify(type) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/backup/notify/${type}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getPack(id, options = {}) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/backup/pack/${id}`,
        data: options,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static getImagePack(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/backup/image_pack/${id}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  static postPack(pack, options) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: `/api/v1/backup/pack?${m.buildQueryString(options)}`,
        data: pack,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(resolve).catch(reject)
    })
  }

  // static rawRedisGet() {
  //   return new Promise((resolve, reject) => {
  //     m.request({
  //       method: 'GET',
  //       url: '/api/v1/backup/redis-dump',
  //       headers: { Authorization: `Bearer ${AuthService.token}` },
  //       responseType: 'json',
  //       extract: (xhr) => {
  //         const contentDisposition = xhr.getResponseHeader('Content-Disposition')
  //         let fileName = ''

  //         if (contentDisposition) {
  //           const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/
  //           const matches = filenameRegex.exec(contentDisposition)

  //           if (matches != null && matches[1]) {
  //             fileName = matches[1].replace(/['"]/g, '')
  //           }
  //         }

  //         return {
  //           fileName,
  //           data: JSON.parse(xhr.responseText),
  //         }
  //       }
  //     }).then((response) => {
  //       const { fileName, data } = response
  //       const jsonData = JSON.stringify(data, null, 2)
  //       const blob = new Blob([jsonData], { type: 'application/json' })
  //       const url = URL.createObjectURL(blob)
  //       const a = document.createElement('a')

  //       a.href = url
  //       a.download = fileName || 'redis.json'
  //       a.style.display = 'none'

  //       document.body.appendChild(a)
  //       a.click()
  //       document.body.removeChild(a)
  //       URL.revokeObjectURL(url)
  //       resolve()
  //     }).catch(reject)
  //   })
  // }

  // eslint-disable-next-line no-unused-vars
  // static restoreRedisPost(file, progress) {
  //   return new Promise((resolve, reject) => {
  //     const formData = new FormData()
  //     formData.append('backup', file)
  //     m.request({
  //       method: 'POST',
  //       url: '/api/v1/backup/redis-restore',
  //       data: formData,
  //       headers: {
  //         Authorization: `Bearer ${AuthService.token}`
  //       },
  //       extract: Util.extractor,
  //       config(xhr) {
  //         xhr.upload.addEventListener('progress', (e) => {
  //           progress = e.loaded / e.total
  //           m.redraw()
  //         })
  //       }
  //     }).then(resolve).catch(reject)
  //   })
  // }
}

export default BackupModel
