import m from 'mithril'
import AlertsModel from '../models/alerts'

export default class Alerts extends AlertsModel {
  componentAccessPointHeader(accessPointAlerts) {
    return m('div', {
      class: 'alerts__access-point-header',
      onclick: event => {
        const header = event.target.closest('.alerts__access-point-header')
        if (header) header.closest('.alerts__access-point').classList.toggle('toggle')
        this.clearPointAlertsLimits(accessPointAlerts[0].access_point_uuid)
      }
    }, [
      m('div', { class: 'alerts__access-point-header__box' }, [
        m('div', { class: 'alerts__access-point-header__box-icon' }, [
          m('i', { class: 'alerts__access-point-header__icon-status fas fa-shield-alt' })
        ]),
        m('h6', { class: 'alerts__access-point-header__name' }, accessPointAlerts[0].access_point_name)
      ]),
      m('p', { class: 'alerts__access-point-header__alerts-count' }, m('strong', `количество тревог (${accessPointAlerts.length})`))
    ])
  }

  componentAccessPointAlert(alert) {
    return m('div', { class: 'alerts__access-point__alert', 'data-alert-uuid': `${alert.uuid}` }, [
      m('div', {
        class: 'alerts__access-point__alert-header',
        onclick() {
          this.parentNode.classList.toggle('alerts__show-form')
        }
      }, [
        m('p', { class: 'alerts__access-point__alert-header-reason' }, alert.event_reason),
        m('p', { class: 'alerts__access-point__alert-header-date' }, `${alert.event_date} ${alert.event_time}`),
      ]),
      m('div', { class: 'alerts__access-point__alert-form', 'data-alert-form': `${alert.uuid}` }, [
        m('textarea', {
          class: 'alerts__access-point__alert-form-textarea',
          placeholder: 'Комментарий к принятию тревоги',
          'data-alert-form-textarea': `${alert.uuid}`,
        }),
        m('p', {
          class: 'alerts__access-point__alert-form-btn',
          onclick: (e) => {
            // Синхронизация тревог в разных списках дублирующихся компонентов
            const currentAlert = e.target.parentNode.parentNode
            const alertsList = e.target.parentNode.parentNode.parentNode.children
            const pos = [...alertsList].indexOf(currentAlert)
            const comment = alertsList[pos].querySelector('.alerts__access-point__alert-form-textarea').value
            let componentsAlertList = document.querySelectorAll('.alerts__access-point__alerts-list')
            componentsAlertList = [...componentsAlertList]
            componentsAlertList.forEach(item => {
              const alerts = item.children
              if (!alerts[pos]) return
              alerts[pos].classList.remove('alerts__show-form')
              alerts[pos].querySelector('.alerts__access-point__alert-form-textarea').value = ''
            })
            this.acceptAlert(alert, comment)
          }
        }, 'Принять тревогу')
      ])
    ])
  }

  componentAccessPointAlertsList(accessPointAlerts) {
    return m('div', { class: 'alerts__access-point__alerts-list' }, accessPointAlerts.map(alert => this.componentAccessPointAlert(alert)))
  }

  componentShowMoreAlerts(accessPointAlerts, that) {
    const alert = accessPointAlerts[0]
    const uuid = alert.access_point_uuid
    if (that.access_point_alerts_limit[uuid] >= accessPointAlerts.length) return
    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point__more-alerts' }, [
      m('p', {
        class: 'alerts__access-point__show-more-btn',
        onclick() {
          that.access_point_alerts_limit[uuid] += that.defaul_alerts_limit
        }
      }, 'Показать ещё тревоги', m('i', { class: 'fas fa-cloud-upload-alt', style: 'margin-left: 10px;' })),
    ])
  }

  componentShowAllAlerts(accessPointAlerts, that) {
    const alert = accessPointAlerts[0]
    const uuid = alert.access_point_uuid
    if (that.access_point_alerts_limit[uuid] >= accessPointAlerts.length) return
    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point__more-alerts alerts__access-point__more-alerts-dark' }, [
      m('p', {
        class: 'alerts__access-point__show-more-btn alerts__access-point__show-more-btn-dark',
        onclick() {
          that.access_point_alerts_limit[uuid] = accessPointAlerts.length
        }
      }, 'Показать все тревоги'),
    ])
  }

  componentShowBtns(accessPointAlerts, that) {
    return m('.alerts__access-point__more', [
      this.componentShowMoreAlerts(accessPointAlerts, that),
      this.componentShowAllAlerts(accessPointAlerts, that)
    ])
  }

  componentAcceptAccessPoint(alert, that) {
    return m('div', { class: 'alerts__access-point__accept' }, [
      m('p', {
        class: 'alerts__access-point__accept-btn-show',
        onclick() {
          const el = this.parentNode.querySelector('.alerts__access-point__accept-form')
          if (!el.style.display) el.style.display = 'none'
          // eslint-disable-next-line no-unused-expressions
          el.style.display === 'none' ? el.style.display = 'flex' : el.style.display = 'none'
        }
      }, 'Принять все тревоги'),
      m('div', { class: 'alerts__access-point__accept-form' }, [
        m('textarea', {
          class: 'alerts__access-point__accept-textarea',
          placeholder: 'Комментарий к принятию тревог',
          oninput() {
            that.comments[alert.access_point_uuid] = this.value
          }
        }),
        m('p', {
          class: 'alerts__access-point__accept-btn',
          onclick: () => {
            const access_point_uuid = alert.access_point_uuid
            const comment = that.comments[access_point_uuid]
            const data = { access_point_uuid, comment }
            this.acceptAlertsByAccessPoint(data)
          }
        }, 'Принять')
      ])
    ])
  }

  componentAccessPoint(accessPointAlerts) {
    const alert = accessPointAlerts[0] // Получения данных о точке прохода из любой тревоги
    if (!alert) return

    if (!this.access_point_alerts_limit[alert.access_point_uuid]) this.access_point_alerts_limit[alert.access_point_uuid] = this.defaul_alerts_limit
    const limit = this.access_point_alerts_limit[alert.access_point_uuid] // Лимит отображаеммых тревог
    const limitAlerts = accessPointAlerts.slice(-limit).reverse() // Берем тревоги с конца (последние события)

    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point', 'data-access-point-uuid-status': alert.access_point_uuid }, [
      this.componentAccessPointHeader(accessPointAlerts),
      this.componentAccessPointAlertsList(limitAlerts),
      this.componentShowBtns(accessPointAlerts, this),
      this.componentAcceptAccessPoint(alert, this)
    ])
  }

  renderComponentAccessPoints(accessPoints) {
    const points = Object.keys(accessPoints)
    points.sort() // Сортируем точки, чтобы они не меняли местоположение в спике
    return points.map(point => this.componentAccessPoint(this.sorted_alerts[point]))
  }

  view() {
    return m('div', { class: 'alerts' }, [
      m('div', { class: 'alerts__header' }, m('h4', { class: 'alerts__header-text' }, 'Тревоги')),
      m('div', { class: 'alerts__access-points-list' }, this.renderComponentAccessPoints(this.sorted_alerts))
    ])
  }
}
