'use strict'
import m from 'mithril'
import Util from '../../util'
import AuthService from '../../services/auth'
import AbstractAccessPointModel from './abstract-access-point'
import SingleAccessPointModel from './single-access-point'
import DoubleAccessPointModel from './double-access-point'
import TurnstileAccessPointModel from './turnstile-access-point'
import TurnstileWithCardBoxAccessPointModel from './turnstile-with-card-box-access-point'

/**
 * Create new access point model instance depending on it's type
 * @param  {string} type - access point type: one of single, double, turnstile
 * @return {SingleAccessPointModel|DoubleAccessPointModel|TurnstileAccessPointModel|TurnstileWithCardBoxAccessPointModel}      new model instance
 */
function createNew(point) {
  switch (point.type) {
    case 'single': return new SingleAccessPointModel(point)
    case 'double': return new DoubleAccessPointModel(point)
    case 'turnstile': return new TurnstileAccessPointModel(point)
    case 'turnstile_with_card_box': return new TurnstileWithCardBoxAccessPointModel(point)
    default: return new AbstractAccessPointModel(point)
  }
}

class AccessPointsFactory {
  /**
   * Get all access points
   * @return {Promise<AbstractAccessPointModel[]>} promise with array of access points or error
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points',
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => {
        resolve(data.map(point => createNew(point)))
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Get access point by UUID
   * @param  {string} uuid
   * @return {Promise<AbstractAccessPointModel>}      promise with access point model or error
   */
  static loadById(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/access_points/${uuid}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(createNew(data)))
      .catch(err => reject(err))
    })
  }

  /**
   * Create new access point model instance depending on it's type
   * @param  {string} type - access point type: one of single, double, turnstile
   * @return {SingleAccessPointModel|DoubleAccessPointModel|TurnstileAccessPointModel|TurnstileWithCardBoxAccessPointModel}      new model instance
   */
  static createNew(type) {
    switch (type) {
      case 'single': return new SingleAccessPointModel()
      case 'double': return new DoubleAccessPointModel()
      case 'turnstile': return new TurnstileAccessPointModel()
      case 'turnstile_with_card_box': return new TurnstileWithCardBoxAccessPointModel()
      default: return new SingleAccessPointModel()
    }
  }
}

export default AccessPointsFactory
