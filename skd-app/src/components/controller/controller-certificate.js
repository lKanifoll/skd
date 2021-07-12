import m from 'mithril'
import Status from '../status'
import AuthService from '../../services/auth'
import Util from '../../utils/util'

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
      headers: { Authorization: `Bearer ${AuthService.token}` },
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
        if (err.status === 401) { m.route.set('/login'); return }
        this.status_.error = `Не удалось загрузить сертификат: ${err.message}`
        this.loading_ = false
      })
  }

  view() {
    return m('.row', m('.col-lg-11.col-xl-6', [
      m('.d-flex.flex-column.flex-md-row.pb-2', [
        m('span.h1.flex-grow-1', 'SSL сертификаты')
      ]),

      m('.dropdown-divider.pb-3'),

      m('#system_certificate_status'),

      m('h6', 'Для установки сертификата в систему необходимо:'),
      m('ul.pb-2', [
        m('li', 'Загрузить корневой сертификат на диск'),
        m('li', 'Запустить загруженный файл (skd-root.crt)'),
        m('li', 'В окне просмотра данных корневого сертификата нажать на кнопку "Установить сертификат"'),
        m('li', 'В мастере импорта в секции "Расположение хранилища" выбираем пункт "Текущий пользователь"'),
        m('li', 'Затем выбираем пункт "Поместить все сертификаты в следующее хранилище" и устанавливаем "Доверенные корневые центры сертификации"'),
      ]),

      m('.dropdown-divider.mt-0.mb-4'),

      m('', [
        m('.col-6.pl-0.mb-2', [
          m('button.btn.btn-outline-dark.btn-block', {
            disabled: this.loading_,
            onclick: () => { this.loadCertificate('root') }
          }, [
            this.loading_
              ? m('.spinner-grow')
              : 'Получить корневой сертификат'
          ]),
        ]),
        m('.col-6.pl-0.mb-2', [
          m('button.btn.btn-outline-dark.btn-block', {
            disabled: this.loading_,
            onclick: () => { this.loadCertificate('server') }
          }, [
            this.loading_
              ? m('.spinner-grow')
              : 'Получить сертификат сервера'
          ])
        ])
      ])
    ]))
  }
}
