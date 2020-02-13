'use strict'
import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../util'

export default class ControllerCertificate {
  constructor() {
    this.status_ = new Status()
    this.loading_ = false
  }

  oncreate() {
    m.mount(document.getElementById('system_certificate_status'), this.status_)
  }

  loadCertificate(type) {
    this.loading_ = true

    let cert
    m.request({
      method: 'GET',
      url: '/api/v1/certificate',
      headers: { 'Authorization': `Bearer ${AuthService.token}` },
      extract: Util.extractor,
      data: { type }
    })
      .then(info => {
        cert = new Blob([info.certificate_file], { type: 'text/plain' })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(cert)
        a.download = `skd-${type}.crt`
        document.body.append(a)
        a.click()
        window.setImmediate(() => {
          document.body.removeChild(a)
          window.URL.revokeObjectURL(a.url)
        })
        this.loading_ = false
      })
      .catch(err => {
        if (err.status === 401) { return m.route.set('/login') }
        this.status_.error = `Не удалось загрузить сертификат: ${err.message}`
        this.loading_ = false
      })
  }

  view() {
    return m('.container', [
      m('#system_certificate_status'),

      m('h6', 'Для установки сертификата в систему необходимо:'),
      m('ul', [
        m('li', 'Загрузить корневой сертификат на диск'),
        m('li', 'Запустить загруженный файл (skd-root.csr)'),
        m('li', 'В окне просмотра данных корневого сертификата нажать на кнопку "Установить сертификат"'),
        m('li', 'В мастере импорта в секции "Расположение хранилища" выбираем пункт "Текущий пользователь"'),
        m('li', 'Затем выбираем пункт "Поместить все сертификаты в следующее хранилище" и устанавливливаем "Доверенные корневые центры сертификации"'),
      ]),

      m('button.btn.btn-outline-dark.btn-block.mb-2', {
        disabled: this.loading_,
        onclick: () => { this.loadCertificate('root') }
      }, [
        this.loading_ ?
          m('.spinner-grow'):
          'Получить корневой сертификат'
      ]),
      m('button.btn.btn-outline-dark.btn-block', {
        disabled: this.loading_,
        onclick: () => { this.loadCertificate('server') }
      }, [
        this.loading_ ?
          m('.spinner-grow'):
          'Получить сертификат сервера'
      ]),
    ])
  }
}
