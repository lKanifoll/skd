import m from 'mithril'
import BasicComponent from '../common/basic-component'
import ProgressBar from '../progress-bar'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

export default class Service extends BasicComponent {
  constructor() {
    super()
    this.service = {}
    this.waiting_ = false
    this.progress_ = 0
    this.loaded = 0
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
    m.redraw()
    return this.readRedisRestoreFile()
  }

  readRedisRestoreFile() {
    this.file = null
    return new Promise(() => {
      const input = document.createElement('input')
      input.type = 'file'

      input.onchange = e => {
        this.lastConfirm = true
        this.showConfirmModal('confirm-restore-modal')
        if (e.target.files != null && e.target.files[0] != null) {
          this.file = e.target.files[0]
        }
        // this.waiting_ = true
        // if (e.target.files != null && e.target.files[0] != null) {
        //   this.importRedisRestoreFile(e.target.files[0]).then(() => {
        //     resolve()
        //   }).catch((err) => {
        //     reject(err)
        //   })
        // }
      }
      input.accept = '.json'

      input.click()
    })
  }

  async importRedisRestoreFile(file) {
    await this.restoreRedisPost(file).finally(() => {
      this.waiting_ = false
    })
  }

  rawRedisGet() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/backup/redis-dump',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        responseType: 'json',
        extract: (xhr) => {
          const contentDisposition = xhr.getResponseHeader('Content-Disposition')
          let fileName = ''

          if (contentDisposition) {
            const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/
            const matches = filenameRegex.exec(contentDisposition)

            if (matches != null && matches[1]) {
              fileName = matches[1].replace(/['"]/g, '')
            }
          }

          return {
            fileName,
            data: JSON.parse(xhr.responseText),
          }
        },
        config: (xhr) => {
          xhr.onprogress = (event) => {
            this.loaded = (event.loaded / 1000).toFixed(1)
            m.redraw()
          }
        }
      }).then((response) => {
        const { fileName, data } = response
        const jsonData = JSON.stringify(data, null, 2)
        const blob = new Blob([jsonData], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')

        a.href = url
        a.download = fileName || 'redis.json'
        a.style.display = 'none'

        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        URL.revokeObjectURL(url)
        resolve()
      }).catch(reject)
    })
  }

  hidePopup(id) {
    const element = document.getElementById(id)
    if (element) element.style.display = 'none'
  }

  showConfirmModal(id) {
    const element = document.getElementById(id)
    if (element) element.style.display = 'flex'
  }

  renderWarningPopup() {
    return m('.access-point__confirm-window.access-point__delete-point-window', {
      id: 'confirm-restore-modal',
      onclick: e => {
        const element = e.target
        if (e.target.classList.contains('access-point__delete-point-window')) element.style.display = 'none'
      }
    }, m('.access-point__confirm-window__block', [
      m('h2.access-point__confirm-window__block-action-name', 'Восстановление данных'),
      m('p.access-point__confirm-window__block-text', [
        m('text', 'Вы действительно хотите восстановить данные БД из снапшота?'), m('br'),
        m('text.text-danger', 'Это действие полностью удалит все имеющиеся данные в базе и заменит данными из дампа!'),
      ]),
      m('.access-point__confirm-window__block-buttons', [
        m('button', {
          class: 'button btn btn-outline-secondary btn-large',
          onclick: () => {
            this.lastConfirm = false
            this.file = null
            this.hidePopup('confirm-restore-modal')
          }
        }, 'Отмена'),
        m('button', {
          class: 'button btn btn-outline-danger btn-large',
          onclick: () => {
            this.hidePopup('confirm-restore-modal')
            if (this.lastConfirm) {
              if (this.file !== null) {
                this.waiting_ = true
                this.importRedisRestoreFile(this.file)
                this.lastConfirm = false
              }
            } else {
              this.onRestoreRedis().finally(() => {
                this.waiting_ = false
              })
            }
          }
        }, 'Восстановить'),
      ]),
    ]))
  }

  // eslint-disable-next-line no-unused-vars
  restoreRedisPost(file) {
    return new Promise((resolve, reject) => {
      const formData = new FormData()
      formData.append('backup', file)
      m.request({
        method: 'POST',
        url: '/api/v1/backup/redis-restore',
        data: formData,
        headers: {
          Authorization: `Bearer ${AuthService.token}`
        },
        extract: Util.extractor,
        config: (xhr) => {
          xhr.upload.addEventListener('progress', (e) => {
            this.progress_ = Math.floor((e.loaded / e.total) * 100)
            m.redraw()
          })
        }
      }).then(resolve).catch(reject)
    })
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
                this.rawRedisGet()
                  .finally(() => {
                    this.waiting_ = false
                    m.redraw()
                  })
              },
              disabled: this.waiting_
            }, [m('i.fas.fa-file-download.mr-3'), 'Скачать']))
        ])
      ]),
      this.loaded ? m('span', `Скачано ${this.loaded} Кб`) : null,
      m('.dropdown-divider .pb-3'),
      m('h6.pb-2.mb-3', 'Восстановить данные БД из снапшота:'),
      m('h6.pb-2.mb-3.text-danger', '(!) это действие полностью удалит все имеющиеся данные в базе и заменит данными из дампа'),
      this.progress_
        ? m('.mb-4', m(ProgressBar, {
          progress: this.progress_,
          stage: this.stage_
        }))
        : null,
      m('', [
        m('.d-flex.align-items-center.mb-2', [
          m('.col-6.pl-0.pb-3',
            m('button.btn.btn-outline-danger.btn-block', {
              type: 'button',
              onclick: () => {
                this.showConfirmModal('confirm-restore-modal')
              },
              disabled: this.waiting_
            }, [m('i.fas.fa-file-upload.mr-3'), 'Восстановить']))
        ])
      ]),
      m('h6.pb-2.mb-3', 'Обратите внимание, что секция "Диагностика БД" должна использоваться только для отладки и устранения проблем с БД. Для создания резервных копий данных используйте "Резервирование конфигурации"'),
      this.renderWarningPopup()
    ])
  }
}
