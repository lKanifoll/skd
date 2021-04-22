import m from 'mithril'
import { DateTime } from 'luxon'
import ProgressBar from '../progress-bar'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import BasicComponent from '../common/basic-component'
// import StaffModel from '../../models/staff'
import BackupModel from '../../models/backup'

let maxObjectsInPack = 0
// const MAX_SIZE_PACK = 300 * 1024 * 1024 // bytes

export default class SkdBackup extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'skd_backup'
    this.componentPath_ = '/controller/skd_backup'
    this.waiting_ = false
    this.progress_ = 0
    this.stage_ = ''
    this.events_ = true
    this.staff_ = true
    this.devices_ = true
    this.skd_config_ = true
    this.replace_ = true
  }

  async sendImportPack(pack, reducedFullPercent, query) {
    let url = '/api/v1/backup'
    if (Object.keys(query).length !== 0) {
      url += '?'
      for (const param in query) {
        url += `${param}=true&`
      }
    }
    try {
      const res = await m.request({
        method: 'POST',
        url,
        data: pack,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      if (res.success) {
        this.progress_ = Math.floor(reducedFullPercent)
      }
    } catch (err) {
      this.onError(err, 'Ошибка во время импорта')
      this.progress_ = 100
      this.waiting_ = false
    }
  }

  onImport() {
    this.stage_ = 'Восстановление резервной копии'
    this.status_.clear()
    this.progress_ = 0

    m.request({
      method: 'POST',
      url: '/api/v1/backup/notify',
      data: { type: 2 },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }).then(() => {}).catch(err => { this.onError(err, 'Ошибка отправки уведомления') })

    const input = document.createElement('input')
    input.type = 'file'

    input.onchange = e => {
      this.waiting_ = true
      const reader = new FileReader()
      reader.onload = async readerEvent => {
        if (maxObjectsInPack === 0) {
          maxObjectsInPack = await m.request({
            method: 'GET',
            url: '/api/v1/backup/pack_size',
            headers: { Authorization: `Bearer ${AuthService.token}` },
            extract: Util.extractor
          })
        }

        const data = {}
        if (this.events_) { data.events = true }
        if (this.staff_) { data.staff = true }
        if (this.devices_) { data.devices = true }
        if (this.skd_config_) { data.skd_config = true }
        if (this.replace_) { data.replace = true }

        const dataLength = Object.keys(data).length
        if (dataLength === 0 || (dataLength === 1 && data.replace)) {
          this.status_.error = 'Ничего не выбрано'
          this.progress_ = 100
          this.waiting_ = false
          return
        }

        const content = readerEvent.target.result
        const jsonData = JSON.parse(content.toString())
        let postedObjects = 0
        let postPack = {}
        let allObjects = 0
        for (const key in jsonData) {
          allObjects += jsonData[key].length
        }

        const imagePacksCount = jsonData.images == null ? 0 : Math.ceil(jsonData.images.length / maxObjectsInPack.images)
        const packsCount = Math.ceil(allObjects / maxObjectsInPack.common)
        const addPercent = 100 / (imagePacksCount + packsCount)
        let reducedFullPercent = 0

        if (imagePacksCount > 0) {
          const key = 'images'

          const objectsArray = jsonData[key]
          postPack[key] = []
          for (let i = 0; i < objectsArray.length; ++i) {
            postPack[key].push(objectsArray[i])
            postedObjects++
            if (postedObjects >= maxObjectsInPack.images) {
              reducedFullPercent += addPercent
              await this.sendImportPack(postPack, reducedFullPercent, data)
              postPack = {}
              postPack[key] = []
              postedObjects = 0
            }
          }

          if (postPack[key].length === 0) {
            delete postPack[key]
          } else {
            reducedFullPercent += addPercent
            await this.sendImportPack(postPack, reducedFullPercent, data)
            postPack = {}
            postedObjects = 0
          }

          delete jsonData[key]
        }

        for (const key in jsonData) {
          const objectsArray = jsonData[key]
          postPack[key] = []
          for (let i = 0; i < objectsArray.length; ++i) {
            postPack[key].push(objectsArray[i])
            postedObjects++
            if (postedObjects >= maxObjectsInPack.common) {
              reducedFullPercent += addPercent
              await this.sendImportPack(postPack, reducedFullPercent, data)
              postPack = {}
              postPack[key] = []
              postedObjects = 0
            }
          }

          if (postPack[key].length === 0) { delete postPack[key] }
        }

        if (Object.keys(postPack).length !== 0) {
          await this.sendImportPack(postPack, 99, data)
        }

        m.request({
          method: 'POST',
          url: '/api/v1/backup/notify',
          data: { type: 3, params: data },
          headers: { Authorization: `Bearer ${AuthService.token}` },
          extract: Util.extractor
        }).then(() => {}).catch(err => { this.onError(err, 'Ошибка отправки уведомления') })

        this.status_.success = 'Импорт завершён'
        this.progress_ = 100
        this.waiting_ = false
      }

      if (e.target.files != null && e.target.files[0] != null) {
        reader.readAsText(e.target.files[0], 'UTF-8')
      }
    }

    input.click()
  }

  saveFile(fileJsonData, pack = '') {
    if (fileJsonData === '{}') { return }
    try {
      const ext = '.json'
      const filename = `${pack}skd_backup_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}${ext}`
      const file = new Blob([fileJsonData])
      if (window.navigator.msSaveOrOpenBlob) { // IE10+
        window.navigator.msSaveOrOpenBlob(file, filename)
      } else {
        const url = window.URL.createObjectURL(file)
        const link = document.createElement('a')
        link.href = url
        link.download = filename
        document.body.append(link)
        link.click()
        window.setImmediate(() => {
          document.body.removeChild(link)
          window.URL.revokeObjectURL(url)
        })
      }
    } catch (err) {
      this.onError(err, 'Ошибка во время экспорта')
      this.progress_ = 100
      this.waiting_ = false
    }
  }

  async exportPack(packNumber, params = null) {
    const requestBody = {
      method: 'GET',
      url: `/api/v1/backup/pack/${packNumber}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }

    if (params != null) {
      requestBody.data = params
    }

    try {
      return await m.request(requestBody) // pack
    } catch (err) {
      this.onError(err, 'Не удалось загрузить данные')
      this.progress_ = 100
      this.waiting_ = false
      return ''
    }
  }

  async exportPackImage(packNumber) {
    const requestBody = {
      method: 'GET',
      url: `/api/v1/backup/image_pack/${packNumber}`,
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    }

    try {
      return await m.request(requestBody) // pack
    } catch (err) {
      this.onError(err, 'Не удалось загрузить данные')
      this.progress_ = 100
      this.waiting_ = false
      return ''
    }
  }

  gluePacks(commonPack, downloadedPack) {
    for (const key in downloadedPack) {
      const gluingArray = downloadedPack[key]
      if (gluingArray != null) {
        if (commonPack[key] == null) { commonPack[key] = [] }
        const glueLength = gluingArray.length
        for (let i = 0; i < glueLength; ++i) {
          commonPack[key].push(gluingArray[i])
        }
      }
    }
  }

  async onExport() {
    this.stage_ = 'Загрузка резервной копии'
    this.status_.clear()
    this.waiting_ = true
    this.progress_ = 0

    try {
      await BackupModel.notify(0)
    } catch (err) {
      this.onError(err, 'Ошибка отправки уведомления')
    }

    const backupOpt = {}
    if (this.events_) { backupOpt.events = true }
    if (this.staff_) { backupOpt.staff = true }
    if (this.devices_) { backupOpt.devices = true }
    if (this.skd_config_) { backupOpt.skd_config = true }

    const dataLength = Object.keys(backupOpt).length
    if (dataLength === 0) {
      this.status_.warning = 'Ничего не выбрано'
      this.progress_ = 100
      this.waiting_ = false
      return
    }

    try {
      const calculation = await BackupModel.getCalculation(backupOpt)
      this.progress_ = 0

      const backupData = {}
      for (let i = 0; i < calculation.packs_count; ++i) {
        const pack = await BackupModel.getPack(i, backupOpt)
        this.gluePacks(backupData, pack)
        this.progress_ = Math.round(((i + 1) * 100) / calculation.packs_count)
        m.redraw()
      }

      this.saveFile(JSON.stringify(backupData, null, 2))
      this.progress_ = 100
      this.waiting_ = false
      BackupModel.notify(1).catch(err => this.onError(err, 'Ошибка отправки уведомления'))
    } catch (err) {
      this.progress_ = 100
      this.waiting_ = false
      this.onError(err, 'Не удалось загрузить данные')
    }

    // m.request(requestOptions).then(async answer => {
    // if (maxObjectsInPack === 0) {
    //   maxObjectsInPack = await m.request({
    //     method: 'GET',
    //     url: '/api/v1/backup/pack_size',
    //     headers: { Authorization: `Bearer ${AuthService.token}` },
    //     extract: Util.extractor
    //   })
    // }

    //   if (answer.success == null) {
    //     this.progress_ = 90
    //     this.saveFile(JSON.stringify(answer))
    //   } else {
    //     const imagePacksCount = requestOptions.data == null || requestOptions.data.staff ? Math.ceil(await StaffModel.count(false) / maxObjectsInPack.images) : 0
    //     const packsCount = Math.ceil(answer.count / maxObjectsInPack.common)
    //     const percentAdd = 100 / (imagePacksCount + packsCount)
    //     let localProgress = 0
    //     this.progress_ = 0
    //     let commonPack = {}
    //     let commonLength = 0
    //     let frontPackNumber = 0

    //     if (imagePacksCount > 0) {
    //       for (let i = 0; i < imagePacksCount; ++i) {
    //         const currentPack = await this.exportPackImage(i, data)
    //         if (currentPack === '' || Object.keys(currentPack).length === 0) {
    //           localProgress += percentAdd
    //           this.progress_ = Math.floor(localProgress)
    //           continue
    //         }

    //         const currentPackLength = JSON.stringify(currentPack).length

    //         if (commonLength + currentPackLength > MAX_SIZE_PACK) {
    //           this.saveFile(JSON.stringify(commonPack), `pack_${frontPackNumber}_`) // create front-pack
    //           frontPackNumber++
    //           commonPack = {}
    //           commonLength = 0
    //         }

    //         commonLength += currentPackLength
    //         gluePacks(commonPack, currentPack)
    //         localProgress += percentAdd
    //         this.progress_ = Math.floor(localProgress)
    //         if (currentPack.finally) {
    //           delete commonPack.finally
    //           this.progress_ = Math.floor((localProgress = percentAdd * imagePacksCount))
    //           break
    //         }
    //       }
    //     }

    //     for (let i = 0; i < packsCount; ++i) {
    //       const currentPack = await this.exportPack(i, data)
    //       if (currentPack === '' || Object.keys(currentPack).length === 0) {
    //         localProgress += percentAdd
    //         this.progress_ = Math.floor(localProgress)
    //         continue
    //       }

    //       const currentPackLength = JSON.stringify(currentPack).length

    //       if (commonLength + currentPackLength > MAX_SIZE_PACK) {
    //         this.saveFile(JSON.stringify(commonPack), `pack_${frontPackNumber}_`) // create front-pack
    //         frontPackNumber++
    //         commonPack = {}
    //         commonLength = 0
    //       }

    //       commonLength += currentPackLength
    //       gluePacks(commonPack, currentPack)
    //       localProgress += percentAdd
    //       this.progress_ = Math.floor(localProgress)
    //     }

    //     if (frontPackNumber === 0) {
    //       this.saveFile(JSON.stringify(commonPack))
    //     }
    //   }

    //   m.request({
    //     method: 'POST',
    //     url: '/api/v1/backup/notify',
    //     data: { type: 1 },
    //     headers: { Authorization: `Bearer ${AuthService.token}` },
    //     extract: Util.extractor
    //   }).then(() => {}).catch(err => { this.onError(err, 'Ошибка отправки уведомления') })
    //   this.progress_ = 100
    //   this.waiting_ = false
    // })
    //   .catch(err => {
    //     this.onError(err, 'Не удалось загрузить данные')
    //     this.progress_ = 100
    //     this.waiting_ = false
    //   })
  }

  view() {
    return m('.row', m('.col-lg-11.col-xl-6#skd_backup', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'Резервирование'),
      ]),

      m('.dropdown-divider.pb-3'),

      m('#skd_backup_status'),

      m('h6.pb-2', 'Выберите разделы для импорта или экспорта:'),
      m('.mb-3', [
        m('.row.ml-2', [
          m('.col-md-4.col-6', [
            m('.custom-control.custom-checkbox.py-2.py-md-0', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.events_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.events_ = !this.events_ },
                disabled: this.waiting_
              }, 'События')
            ]),
            m('.custom-control.custom-checkbox.py-2.py-md-0', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.staff_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.staff_ = !this.staff_ },
                disabled: this.waiting_
              }, 'Персонал')
            ])
          ]),
          m('.col-md-4.col-6', [
            m('.custom-control.custom-checkbox.py-2.py-md-0', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.devices_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.devices_ = !this.devices_ },
                disabled: this.waiting_
              }, 'Оборудование')
            ]),
            m('.custom-control.custom-checkbox.py-2.py-md-0', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.skd_config_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.skd_config_ = !this.skd_config_ },
                disabled: this.waiting_
              }, 'Настройки СКД')
            ]),
          ]),
        ]),
      ]),

      m('.dropdown-divider.mt-0.mb-4'),

      this.progress_ && this.progress_ < 100
        ? m('.mb-4', m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        }))
        : null,

      m('', [
        m('.d-flex.align-items-center.mb-2', [
          m('.col-6.pl-0',
            m('button.btn.btn-outline-dark.btn-block.mr-2', {
              type: 'button',
              onclick: this.onImport.bind(this),
              disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_)
            }, [m('i.fas.fa-file-import.mr-3'), 'Импорт'])),
          m('.custom-control.custom-checkbox', [
            m('input.custom-control-input', {
              type: 'checkbox',
              checked: this.replace_,
              disabled: this.waiting_
            }),
            m('label.custom-control-label', {
              onclick: () => { this.replace_ = !this.replace_ },
              disabled: this.waiting_
            }, 'Замещение при совпадении')
          ]),
        ]),
        m('.col-6.pl-0',
          m('button.btn.btn-outline-dark.btn-block', {
            type: 'button',
            onclick: this.onExport.bind(this),
            disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_)
          }, [m('i.fas.fa-file-export.mr-3'), 'Экспорт']))
      ])
    ]))
  }
}
