import m from 'mithril'
import { DateTime } from 'luxon'
import ProgressBar from '../progress-bar'
import BasicComponent from '../common/basic-component'
import BackupModel from '../../models/backup'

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
    this.visitors_ = true
    this.devices_ = true
    this.skd_config_ = true
    this.replace_ = true
    this.removed_ = false
  }

  oncreate() {
    super.oncreate()
    this.removed_ = false
  }

  onremove() {
    this.removed_ = true
  }

  readImportFile() {
    const input = document.createElement('input')
    input.type = 'file'

    input.onchange = e => {
      this.waiting_ = true
      const reader = new FileReader()

      if (e.target.files != null && e.target.files[0] != null) {
        reader.readAsText(e.target.files[0], 'UTF-8')
      }

      reader.onload = readerEvent => {
        this.importBackupFile(readerEvent.target.result.toString())
      }
    }
    input.accept = '.json'

    input.click()
  }

  readRedisRestoreFile() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input')
      input.type = 'file'

      input.onchange = e => {
        this.waiting_ = true
        if (e.target.files != null && e.target.files[0] != null) {
          this.importRedisRestoreFile(e.target.files[0]).then(() => {
            resolve()
          }).catch((err) => {
            reject(err)
          })
        }
      }
      input.accept = '.json'

      input.click()
    })
  }

  async importRedisRestoreFile(file) {
    await BackupModel.restoreRedisPost(file)
  }

  async importBackupFile(fileData) {
    try {
      const maxObjectsInPack = await BackupModel.getMaxPackSize()

      const importOpt = {}
      if (this.events_) { importOpt.events = true }
      if (this.staff_) { importOpt.staff = true }
      if (this.visitors_) { importOpt.visitors = true }
      if (this.devices_) { importOpt.devices = true }
      if (this.skd_config_) { importOpt.skd_config = true }
      if (this.replace_) { importOpt.replace = true }

      const dataLength = Object.keys(importOpt).length
      if (dataLength === 0 || (dataLength === 1 && importOpt.replace)) {
        this.status_.warning = 'Ничего не выбрано'
        this.progress_ = 100
        this.waiting_ = false
        return
      }

      const jsonData = JSON.parse(fileData)
      let postedObjects = 0
      let postPack = {}
      let allObjects = 0
      this.progress_ = 1
      m.redraw()

      for (const key in jsonData) {
        allObjects += jsonData[key].length
      }

      const imagesData = jsonData.images
      const authUsers = jsonData.auth_users
      delete jsonData.images
      delete jsonData.auth_users

      let freeSpace = maxObjectsInPack.common
      for (const type in jsonData) {
        if (this.removed_) { return }

        const objects = jsonData[type]
        postPack[type] = postPack[type] || []

        if (objects.length < freeSpace) {
          postPack[type].push(...objects)
          freeSpace -= objects.length
          continue
        }

        postPack[type].push(...objects.slice(0, freeSpace))
        let offset = freeSpace

        for (;;) {
          // Send pack
          await BackupModel.postPack(postPack, importOpt)
          postPack = {}
          postedObjects += maxObjectsInPack.common
          this.progress_ = Math.floor((postedObjects * 100) / allObjects) || 1
          m.redraw()

          // Start new pack
          postPack[type] = []
          freeSpace = maxObjectsInPack.common

          // Check if remaining objects of current type less than pack size
          const objectLeft = objects.length - offset - 1
          if (objectLeft < freeSpace) {
            postPack[type].push(...objects.slice(offset))
            freeSpace -= objectLeft
            await BackupModel.postPack(postPack, importOpt)
            postPack = {}
            break
          }

          postPack[type].push(...objects.slice(offset, offset + freeSpace))
          offset += freeSpace
        }
      }

      if (Object.keys(postPack).length) {
        await BackupModel.postPack(postPack, importOpt)
      }

      if (this.staff_ || this.visitors_) {
        // Images
        maxObjectsInPack.images = maxObjectsInPack.images || 20
        postPack = {}
        for (let i = 0; i < imagesData?.length; i += maxObjectsInPack.images) {
          let stop = i + maxObjectsInPack.images
          stop = stop > imagesData.length ? imagesData.length : stop
          postPack.images = imagesData.slice(i, stop)
          await BackupModel.postPack(postPack, importOpt)
          postedObjects += postPack.images.length
          this.progress_ = Math.floor((postedObjects * 100) / allObjects) || 1
          m.redraw()
        }
      }

      // Authorization users should be imported in the end
      if (authUsers && authUsers.length) {
        postPack = { auth_users: authUsers }
        await BackupModel.postPack(postPack, importOpt)
      }

      BackupModel.notify(3).catch(err => this.onError(err, 'Ошибка отправки уведомления'))

      this.status_.success = 'Импорт завершён'
      this.progress_ = 100
      this.waiting_ = false
    } catch (err) {
      this.progress_ = 100
      this.waiting_ = false
      this.onError(err, `Ошибка импорта резервной копии: ${err.message}`)
    }
  }

  onImport() {
    this.stage_ = 'Восстановление резервной копии'
    this.status_.clear()
    this.progress_ = 0

    BackupModel.notify(2).catch(err => this.onError(err, 'Ошибка отправки уведомления'))
    this.readImportFile()
  }

  onRestoreRedis() {
    this.stage_ = 'Восстановление данных redis'
    this.status_.clear()
    this.progress_ = 0
    return this.readRedisRestoreFile()
  }

  saveFile(fileJsonData) {
    if (fileJsonData === '{}') { return }
    try {
      const ext = '.json'
      const filename = `skd_backup_${DateTime.local().toFormat('dd.MM.yyyy__HH:mm')}${ext}`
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
    if (this.visitors_) { backupOpt.visitors = true }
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
      this.progress_ = 1
      m.redraw()
      const calculation = await BackupModel.getCalculation(backupOpt)

      const backupData = {}
      const overallPacks = calculation.packs_count + (this.staff_ ? calculation.images_packs_count : 0)

      let gotPacks = 0
      // Everything except images
      for (let i = 0; ; ++i) {
        if (this.removed_) { return }

        const pack = await BackupModel.getPack(i, backupOpt)
        if (!Object.keys(pack).length) { break }

        this.gluePacks(backupData, pack)
        ++gotPacks
        this.progress_ = Math.round(((gotPacks + 1) * 100) / overallPacks) || 1
        if (this.progress_ > 99) { this.progress_ = 99 }
        m.redraw()
      }

      if (this.staff_ || this.visitors_) {
        // Images
        for (let i = 0; ; ++i) {
          if (this.removed_) { return }
          const pack = await BackupModel.getImagePack(i)

          if (!pack.images || !pack.images.length) { break }

          this.gluePacks(backupData, pack)
          ++gotPacks
          this.progress_ = Math.round(((gotPacks + 1) * 100) / overallPacks) || 1
          if (this.progress_ > 99) { this.progress_ = 99 }
          m.redraw()

          if (pack.images.length < calculation.max_images_in_pack) { break }
        }
      }

      this.saveFile(JSON.stringify(backupData))
      this.progress_ = 100
      this.waiting_ = false
      BackupModel.notify(1).catch(err => this.onError(err, 'Ошибка отправки уведомления'))
    } catch (err) {
      this.progress_ = 100
      this.waiting_ = false
      this.onError(err, 'Не удалось загрузить данные')
    }
  }

  view() {
    return m('.row', m('.col-lg-11.col-xl-6#skd_backup', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'Резервирование конфигурации'),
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
          m('.col-md-4.col-6', [
            m('.custom-control.custom-checkbox.py-2.py-md-0', [
              m('input.custom-control-input', {
                type: 'checkbox',
                checked: this.visitors_,
                disabled: this.waiting_
              }),
              m('label.custom-control-label', {
                onclick: () => { this.visitors_ = !this.visitors_ },
                disabled: this.waiting_
              }, 'Посетители')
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
              disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_ || this.visitors_)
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
        m('.col-6.pl-0.pb-3',
          m('button.btn.btn-outline-dark.btn-block', {
            type: 'button',
            onclick: this.onExport.bind(this),
            disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_ || this.visitors_)
          }, [m('i.fas.fa-file-export.mr-3'), 'Экспорт']))
      ]),
      // m('.d-flex.flex-column.flex-md-row.pb-2.mt-3', [
      //   m('span.h1.flex-grow-1', 'Диагностика БД'),
      // ]),
      // m('.dropdown-divider .pb-3'),
      // m('h6.pb-2.mb-3', 'Скачать полный снапшот базы данных:'),
      // m('', [
      //   m('.d-flex.align-items-center.mb-2', [
      //     m('.col-6.pl-0',
      //       m('button.btn.btn-outline-dark.btn-block.mr-2', {
      //         type: 'button',
      //         onclick: () => {
      //           this.waiting_ = true
      //           BackupModel.rawRedisGet()
      //             .finally(() => {
      //               this.waiting_ = false
      //             })
      //         },
      //         disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_)
      //       }, [m('i.fas.fa-file-download.mr-3'), 'Скачать']))
      //   ])
      // ]),
      // m('.dropdown-divider .pb-3'),
      // m('h6.pb-2.mb-3', 'Восстановить данные БД из снапшота:'),
      // m('h6.pb-2.mb-3.text-danger', '(!) это действие полностью удалит все имеющиеся данные в базе и заменит данными из дампа'),
      // m('', [
      //   m('.d-flex.align-items-center.mb-2', [
      //     m('.col-6.pl-0.pb-3',
      //       m('button.btn.btn-outline-danger.btn-block', {
      //         type: 'button',
      //         onclick: () => {
      //           this.onRestoreRedis().finally(() => {
      //             this.waiting_ = false
      //           })
      //         },
      //         disabled: this.waiting_ || !(this.events_ || this.staff_ || this.devices_ || this.skd_config_)
      //       }, [m('i.fas.fa-file-upload.mr-3'), 'Восстановить']))
      //   ])
      // ]),
      // m('h6.pb-2.mb-3', 'Обратите внимание, что секция "Диагностика БД" должна использоваться только для отладки и устранения проблем с БД. Для создания резервных копий данных используйте "Резервирование конфигурации"'),
    ]))
  }
}
