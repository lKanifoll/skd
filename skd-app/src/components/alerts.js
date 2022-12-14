import m from 'mithril'
import AuthService from '../services/auth'
import sse from '../services/sse-listener'
import Util from '../utils/util'

export default class Alerts {
  constructor() {
    this.sortedAlerts = {}
    this.sseAlertsJurnal = {}
    this.pointsAlertState = {}
    this.comments = {}

    this.topic = 'alerts'

    this.defaulAlertstLimit = 20
    this.alertsLimitByAccessPoint = {}

    this.sseAlertsHandler = this.sseAlertsHandler.bind(this)
  }

  oncreate() {
    this.getSortedAlerts()
    this.getAccessPointsWithAlertState() // Проверяемм точки на наличие текущей тревоги и добавляем в pointsAlertState, если такая есть
    this.showAlertBlock()
    this.seeSubscribe()
  }

  onupdate() {
    this.checkAccessPointsByAlertState()
  }

  onremove() {
    this.seeUnsubscribe()
  }

  seeSubscribe() {
    sse.subscribe(this.topic, this.sseAlertsHandler)
  }

  seeUnsubscribe() {
    sse.unsubscribe(this.topic, this.sseAlertsHandler)
  }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (this.sseAlertsJurnal[event.uuid]) return
    this.addToJurnalAlertEvent(event.uuid) // Что бы избежать срабатывания одного события дважды
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
    this.checkAccessPointsByAlertState()
    this.getSortedAlerts()
  }

  // Прячем или показываем блок тревог в зависимости от их наличия
  showAlertBlock() {
    const navigationBtn = document.querySelector('#componentShowAlertBlock')
    // Компонент alerts всегда есть в navigation, но не всегда на home_page при переходе на другую страницу
    const homePageAlertBlock = document.querySelector('home_page')?.querySelector('.alerts')
    const alerts = Object.keys(this.sortedAlerts).length
    if (!alerts) {
      if (navigationBtn) navigationBtn.style.display = 'none'
      if (homePageAlertBlock) homePageAlertBlock.style.display = 'none'
    } else {
      if (navigationBtn)navigationBtn.style.display = 'block'
      if (homePageAlertBlock) homePageAlertBlock.style.display = 'flex'
    }
  }

  // Записываем в журнал uuid события, чтобы избежать срабатывания одного события дважды
  addToJurnalAlertEvent(uuid) {
    this.sseAlertsJurnal[uuid] = true
  }

  // Устанавливаем цвет щита точки прохода в зависимости от состояни взлома или нормальной работы
  setAlertState(access_point_uuid) {
    this.pointsAlertState[access_point_uuid] = true
    const elements = document.querySelectorAll(`[data-access-point-uuid-status="${access_point_uuid}"]`)
    if ((elements || []).length) elements.forEach(item => item.classList.add('alerts__set-alert-state'))
  }

  // Устанавливаем цвет щита точки прохода в зависимости от состояни взлома или нормальной работы
  removeAlertState(access_point_uuid) {
    delete this.pointsAlertState[access_point_uuid]
    const elements = document.querySelectorAll(`[data-access-point-uuid-status="${access_point_uuid}"]`)
    if ((elements || []).length) elements.forEach(item => item.classList.remove('alerts__set-alert-state'))
  }

  // Проверяем pointsAlertState на наличие точек прохода в тревожном состоянии
  checkAccessPointsByAlertState() {
    for (const access_point_uuid in this.pointsAlertState) this.setAlertState(access_point_uuid)
    this.updateCounterInNavigationBar()
  }

  updateCounterInNavigationBar() {
    const element = document.querySelector('#componentShowAlertBlockValue')
    if (element) element.innerHTML = `Тревоги ${this.countAlerts()}`
  }

  removeAlertFromSortedAlerts(alert) {
    this.sortedAlerts[alert.access_point_uuid] = this.sortedAlerts[alert.access_point_uuid].filter(item => item.uuid !== alert.uuid)
    // Удаляем ключ точки, если в нем закончились тревоги, чтобы showAlertBlock корректно отработал
    if (!this.sortedAlerts[alert.access_point_uuid].length) delete this.sortedAlerts[alert.access_point_uuid]
    this.showAlertBlock()
  }

  countAlerts() {
    let count = 0
    const points = Object.keys(this.sortedAlerts)
    if (points) {
      points.forEach(point => {
        count += this.sortedAlerts[point].length
      })
    }
    return count
  }

  clearPointAlertsLimits(uuid) {
    this.alertsLimitByAccessPoint[uuid] = this.defaulAlertstLimit
  }

  getAccessPointsWithAlertState() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points?alert_state=true',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => { res.forEach(access_point => { this.pointsAlertState[access_point.uuid] = true }) })
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  getSortedAlerts() {
    m.request({
      method: 'GET',
      url: '/api/v1/alerts/sortByAccessPoint',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(alerts => {
        this.sortedAlerts = alerts
        this.showAlertBlock()
      })
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  acceptAlert(alert, comment) {
    alert.comment = comment
    m.request({
      method: 'DELETE',
      url: `/api/v1/alerts/${alert.uuid}`,
      data: { alert },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => this.removeAlertFromSortedAlerts(alert))
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  acceptAlertsByAccessPoint(data) {
    m.request({
      method: 'DELETE',
      url: `/api/v1/alerts/access_points/${data.access_point_uuid}`,
      data: { data },
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(() => this.getSortedAlerts())
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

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
    if (that.alertsLimitByAccessPoint[uuid] >= accessPointAlerts.length) return
    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point__more-alerts' }, [
      m('p', {
        class: 'alerts__access-point__show-more-btn',
        onclick() {
          that.alertsLimitByAccessPoint[uuid] += that.defaulAlertstLimit
        }
      }, 'Показать ещё тревоги', m('i', { class: 'fas fa-cloud-upload-alt', style: 'margin-left: 10px;' })),
    ])
  }

  componentShowAllAlerts(accessPointAlerts, that) {
    const alert = accessPointAlerts[0]
    const uuid = alert.access_point_uuid
    if (that.alertsLimitByAccessPoint[uuid] >= accessPointAlerts.length) return
    // eslint-disable-next-line consistent-return
    return m('div', { class: 'alerts__access-point__more-alerts alerts__access-point__more-alerts-dark' }, [
      m('p', {
        class: 'alerts__access-point__show-more-btn alerts__access-point__show-more-btn-dark',
        onclick() {
          that.alertsLimitByAccessPoint[uuid] = accessPointAlerts.length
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

    if (!this.alertsLimitByAccessPoint[alert.access_point_uuid]) this.alertsLimitByAccessPoint[alert.access_point_uuid] = this.defaulAlertstLimit
    const limit = this.alertsLimitByAccessPoint[alert.access_point_uuid] // Лимит отображаеммых тревог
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
    return points.map(point => this.componentAccessPoint(this.sortedAlerts[point]))
  }

  view() {
    return m('div', { class: 'alerts' }, [
      m('div', { class: 'alerts__header' }, m('h4', { class: 'alerts__header-text' }, 'Тревоги')),
      m('div', { class: 'alerts__access-points-list' }, this.renderComponentAccessPoints(this.sortedAlerts))
    ])
  }
}
