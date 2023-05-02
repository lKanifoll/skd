/**
 * Alerts event model
 */

import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../utils/util'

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

  static deleteAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: '/api/v1/alerts',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      }).then(data => resolve(data))
        .catch(err => { if (err.status === 401) { m.route.set('/login', { redirect: '/skd/cluster' }) } reject(err) })
    })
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
}
