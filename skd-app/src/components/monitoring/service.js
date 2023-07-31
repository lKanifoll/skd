import m from 'mithril'
import BackupModel from '../../models/backup'
import BasicComponent from '../common/basic-component'

export default class Service extends BasicComponent {
  constructor() {
    super()
    this.service = {}
    this.waiting_ = false
    this.progress_ = 0
    this.stage_ = ''
  }

  oncreate() {
    super.oncreate()
    this.removed_ = false
  }

  onremove() {
    this.removed_ = true
  }

  onRestoreRedis() {
    this.stage_ = 'Восстановление данных redis'
    this.status_.clear()
    this.progress_ = 0
    return this.readRedisRestoreFile()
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

  view() {
    return m('monitoring', [m('h1', 'Сервис'),
      m('.d-flex.flex-column.flex-md-row.pb-2.mt-3', [
        m('span.h2.flex-grow-1', 'Диагностика БД'),
      ]),
      m('.dropdown-divider .pb-3'),
      m('h6.pb-2.mb-3', 'Скачать полный снапшот базы данных:'),
      m('', [
        m('.d-flex.align-items-center.mb-2', [
          m('.col-6.pl-0',
            m('button.btn.btn-outline-dark.btn-block.mr-2', {
              type: 'button',
              onclick: () => {
                this.waiting_ = true
                BackupModel.rawRedisGet()
                  .finally(() => {
                    this.waiting_ = false
                  })
              },
              disabled: this.waiting_
            }, [m('i.fas.fa-file-download.mr-3'), 'Скачать']))
        ])
      ]),
      m('.dropdown-divider .pb-3'),
      m('h6.pb-2.mb-3', 'Восстановить данные БД из снапшота:'),
      m('h6.pb-2.mb-3.text-danger', '(!) это действие полностью удалит все имеющиеся данные в базе и заменит данными из дампа'),
      m('', [
        m('.d-flex.align-items-center.mb-2', [
          m('.col-6.pl-0.pb-3',
            m('button.btn.btn-outline-danger.btn-block', {
              type: 'button',
              onclick: () => {
                this.onRestoreRedis().finally(() => {
                  this.waiting_ = false
                })
              },
              disabled: this.waiting_
            }, [m('i.fas.fa-file-upload.mr-3'), 'Восстановить']))
        ])
      ]),
      m('h6.pb-2.mb-3', 'Обратите внимание, что секция "Диагностика БД" должна использоваться только для отладки и устранения проблем с БД. Для создания резервных копий данных используйте "Резервирование конфигурации"'),
    ])
  }
}
