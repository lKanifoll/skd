import m from 'mithril'
import { DateTime } from 'luxon'
import AlertsModel from '../models/alerts'
import sse from '../services/sse-listener'

// Violation notification events limit
const VIOLATIONS_LIMIT = 200

export default class Alerts extends AlertsModel {
  constructor() {
    super()
    this.sorted_alerts = {}
    this.points_state = {}
    this.comments = {}

    this.access_point_alerts_limit = {}
    this.violations = {}

    this.sseAlertsHandler = this.sseAlertsHandler.bind(this)
  }

  oncreate() {
    this.getSortedAlerts()
    this.getAccessPointsWithAlertState() // Проверяемм точки на наличие текущей тревоги и добавляем в pointsAlertState, если такая есть
    this.showAlertBlock()
    this.seeSubscribe()
  }

  onupdate() { this.checkAccessPointsByAlertState() }

  onremove() { this.seeUnsubscribe() }

  /**
   * Alerts SSE
   */

  seeSubscribe() { sse.subscribe('alerts', this.sseAlertsHandler) }

  seeUnsubscribe() { sse.unsubscribe('alerts', this.sseAlertsHandler) }

  sseAlertsHandler(event) {
    // #alert-325 Фоновое прослушивание event.type === 'CLIENT_DELETE_ALERT' нужно для автоматического срабатывания this.getSortedAlerts() после удаления тревоги
    event = JSON.parse(event)
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
    this.checkAccessPointsByAlertState()
    this.getSortedAlerts()
    this.closeForms(`${event.access_point_uuid}:${this.ALERT_TYPES[event.event_reason]}`)
  }

  /**
   * Alerts component methods
   */

  // Прячем или показываем блок тревог в зависимости от их наличия
  showAlertBlock() {
    const navigationBtn = document.querySelector('#componentShowAlertBlock')
    // Компонент alerts всегда есть в navigation, но не всегда на home_page при переходе на другую страницу
    const homePageAlertBlock = document.querySelector('home_page')?.querySelector('.alerts')
    const alerts = Object.keys(this.sorted_alerts).length
    if (!alerts) {
      if (navigationBtn) navigationBtn.style.display = 'none'
      if (homePageAlertBlock) homePageAlertBlock.style.display = 'none'
    } else {
      if (navigationBtn)navigationBtn.style.display = 'block'
      if (homePageAlertBlock) homePageAlertBlock.style.display = 'flex'
    }
  }

  // Устанавливаем цвет щита точки прохода в зависимости от состояни взлома или нормальной работы
  setAlertState(access_point_uuid) {
    this.points_state[access_point_uuid] = true
    const elements = document.querySelectorAll(`[data-access-point-uuid-status="${access_point_uuid}"]`)
    if ((elements || []).length) elements.forEach(item => item.classList.add('alerts__set-alert-state'))
  }

  // Устанавливаем цвет щита точки прохода в зависимости от состояни взлома или нормальной работы
  removeAlertState(access_point_uuid) {
    delete this.points_state[access_point_uuid]
    const elements = document.querySelectorAll(`[data-access-point-uuid-status="${access_point_uuid}"]`)
    if ((elements || []).length) elements.forEach(item => item.classList.remove('alerts__set-alert-state'))
  }

  // Проверяем pointsAlertState на наличие точек прохода в тревожном состоянии
  checkAccessPointsByAlertState() {
    for (const access_point_uuid in this.points_state) this.setAlertState(access_point_uuid)
    this.updateCounterInNavigationBar()
  }

  updateCounterInNavigationBar() {
    const element = document.querySelector('#componentShowAlertBlockValue')
    if (element) element.innerHTML = `Тревоги ${this.countAlerts()}`
  }

  removeAlertFromSortedAlerts(alert) {
    this.sorted_alerts[alert.access_point_uuid] = this.sorted_alerts[alert.access_point_uuid].filter(item => item.uuid !== alert.uuid)
    // Удаляем ключ точки, если в нем закончились тревоги, чтобы showAlertBlock корректно отработал
    if (!this.sorted_alerts[alert.access_point_uuid].length) delete this.sorted_alerts[alert.access_point_uuid]
    this.showAlertBlock()
  }

  countAlerts() {
    const points = Object.keys(this.sorted_alerts)
    return points.length
  }

  /**
   * Alerts component
   */

  componentAccessPointHeader(accessPointAlerts) {
    return m('div', {
      class: 'alerts__access-point-header',
      onclick: async (event) => {
        const header = event.target.closest('.alerts__access-point-header')
        if (header) header.closest('.alerts__access-point').classList.toggle('toggle')
      }
    }, [
      m('div', { class: 'alerts__access-point-header__box' }, [
        m('div', { class: 'alerts__access-point-header__box-icon' }, [
          m('i', { class: 'alerts__access-point-header__icon-status fas fa-shield-alt' })
        ]),
        m('h6', { class: 'alerts__access-point-header__name' }, accessPointAlerts[0].access_point_name)
      ]),
    ])
  }

  componentViolation(violation, index, count) {
    const dateTime = DateTime.fromMillis(violation.timestamp).toFormat('dd.MM.yyyy HH:mm:ss')
    return m('.alerts__access-point__alert-row', [
      m('p.d-flex', { class: 'alerts__access-point__alert-header-reason' }, [m('strong.pr-1.5', `${count - index}`), m('.', ` ${violation.reason}`)]),
      m('p', { class: 'alerts__access-point__alert-header-date' }, `${dateTime}`),
    ])
  }

  closeForms(key) {
    const forms = document.querySelectorAll(`[data-alert-key="${key}"]`)
    forms.forEach((form) => {
      form.classList.remove('alerts__show-form')
    })
  }

  componentAccessPointAlert(alert) {
    const type = alert.type
    const accessPointUuid = alert.access_point_uuid
    const violations = this.violations[accessPointUuid] && this.violations[accessPointUuid][type]
    const dateTime = DateTime.fromMillis(+alert.first).toFormat('dd.MM.yyyy HH:mm:ss')
    const that = this

    return m('div', { class: 'alerts__access-point__alert', 'data-alert-key': `${accessPointUuid}:${type}` }, [
      m('div', {
        class: 'alerts__access-point__alert-header',
        onclick() {
          this.parentNode.classList.toggle('alerts__show-form')
          const uuid = alert.access_point_uuid
          const page_size = alert.count >= VIOLATIONS_LIMIT ? VIOLATIONS_LIMIT : alert.count
          that.getViolations({ uuid, type, page_size }).then(pointViolations => {
            if (!that.violations[uuid]) {
              that.violations[uuid] = {}
            }
            that.violations[uuid][type] = pointViolations
            that.violations[uuid][type].page_size = alert.count - page_size
          })
        }
      }, [
        m('p', { class: 'alerts__access-point__alert-header-reason' }, `${alert.reason} (${alert.count})`),
        m('p', { class: 'alerts__access-point__alert-header-date' }, `${dateTime}`),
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
        }, 'Принять тревогу'),

        violations?.events.map((violation, index) => this.componentViolation(violation, index, violations.count)),
        violations ? this.componentShowMore(accessPointUuid, type) : null
      ])
    ])
  }

  componentAccessPointAlertsList(accessPointAlerts) {
    return m('div', { class: 'alerts__access-point__alerts-list' }, accessPointAlerts.map(alert => this.componentAccessPointAlert(alert)))
  }

  componentShowMore(uuid, type) {
    const violation = this.violations[uuid][type]
    const events = violation.events
    if (violation.events.length >= violation.count) return

    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point__more-alerts' }, [
      m('p', {
        class: 'alerts__access-point__show-more-btn',
        onclick: async () => {
          const violations = await this.getViolations({
            uuid,
            type,
            cursor: events[events.length - 1].uuid,
            page_size: violation.page_size >= VIOLATIONS_LIMIT ? VIOLATIONS_LIMIT : violation.page_size
          })

          violation.events.push(...violations.events)
          violation.page_size -= VIOLATIONS_LIMIT
        }
      }, 'Показать ещё', m('i', { class: 'fas fa-cloud-upload-alt', style: 'margin-left: 10px;' })),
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

    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point', 'data-access-point-uuid-status': alert.access_point_uuid }, [
      this.componentAccessPointHeader(accessPointAlerts),
      this.componentAccessPointAlertsList(accessPointAlerts),
      // this.componentAcceptAccessPoint(alert, this)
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
