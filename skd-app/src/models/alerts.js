/**
 * Alerts event model
 */

import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'
import sse from '../services/sse-listener'

export default class AlertsModel {
  static get TYPE() { return 'alerts' }

  static get UI_NAME() { return 'Тревоги' }

  static getAccessPointsWithAlertState() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points?alert_state=true',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  static getSortedAlerts() {
    m.request({
      method: 'GET',
      url: '/api/v1/alerts/sortByAccessPoint',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } })
  }

  constructor() {
    this.sorted_alerts = {}
    this.points_state = {}
    this.comments = {}

    this.topic = 'alerts'

    this.defaul_alerts_limit = 20
    this.access_point_alerts_limit = {}

    this.sseAlertsHandler = this.sseAlertsHandler.bind(this)
  }

  /**
   * Alerts component support
   */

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

  seeSubscribe() { sse.subscribe(this.topic, this.sseAlertsHandler) }

  seeUnsubscribe() { sse.unsubscribe(this.topic, this.sseAlertsHandler) }

  sseAlertsHandler(event) {
    event = JSON.parse(event)
    if (event.type === 'ALERT') this.setAlertState(event.access_point_uuid)
    if (event.type === 'INFO') this.removeAlertState(event.access_point_uuid)
    this.checkAccessPointsByAlertState()
    this.getSortedAlerts()
  }

  /**
   * Alerts API
   */

  getAccessPointsWithAlertState() {
    m.request({
      method: 'GET',
      url: '/api/v1/access_points?alert_state=true',
      headers: { Authorization: `Bearer ${AuthService.token}` },
      extract: Util.extractor
    })
      .then(res => { res.forEach(access_point => { this.points_state[access_point.uuid] = true }) })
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
        this.sorted_alerts = alerts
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
    let count = 0
    const points = Object.keys(this.sorted_alerts)
    if (points) {
      points.forEach(point => {
        count += this.sorted_alerts[point].length
      })
    }
    return count
  }

  clearPointAlertsLimits(uuid) {
    this.access_point_alerts_limit[uuid] = this.defaul_alerts_limit
  }
}
