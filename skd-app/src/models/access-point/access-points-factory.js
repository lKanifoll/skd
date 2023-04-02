/**
 * Access points factory module
 * @module models/access-point/access-points-factory
 * @see AccessPointsFactory
 * @see AbstractAccessPointModel
 * @see SingleAccessPointModel
 * @see DoubleAccessPointModel
 * @see TurnstileAccessPointModel
 * @see TurnstileWithCardBoxAccessPointModel
 * @see BarrierAccessPointModel`
 */

import m from 'mithril'
import Util from '../../utils/util'
import AuthService from '../../services/auth'
import SingleAccessPointModel from './single-access-point'
import DoubleAccessPointModel from './double-access-point'
import TurnstileAccessPointModel from './turnstile-access-point'
import MantrapAccessPointModel from './mantrap-access-point'
import TurnstileWithCardBoxAccessPointModel from './turnstile-with-card-box-access-point'
import BarrierAccessPointModel from './barrier-access-point'
import LiftAccessPoint from './lift-access-point'

/**
 * Create new access point model instance depending on it's type
 * @param  {string} type - access point type: one of single, double, turnstile
 * @return {SingleAccessPointModel|DoubleAccessPointModel|TurnstileAccessPointModel|TurnstileWithCardBoxAccessPointModel}      new model instance
 */
// eslint-disable-next-line consistent-return
function createNew(point) {
  // eslint-disable-next-line default-case
  switch (point.type) {
    case 'single': return new SingleAccessPointModel(point)
    case 'double': return new DoubleAccessPointModel(point)
    case 'turnstile': return new TurnstileAccessPointModel(point)
    case 'turnstile_with_card_box': return new TurnstileWithCardBoxAccessPointModel(point)
    case 'mantrap': return new MantrapAccessPointModel(point)
    case 'lift': return new LiftAccessPoint(point)
    case 'barrier': return new BarrierAccessPointModel(point)
  }
}

/**
 * AccessPointsFactory implements access points factory
 * @alias AccessPointsFactory
 */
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
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          resolve(data.map(point => createNew(point)))
        })
        .catch(err => reject(err))
    })
  }

  static loadAllFailurePoints() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/access_points?failure_state=true',
        headers: { Authorization: `Bearer ${AuthService.token}` },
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
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => resolve(createNew(data)))
        .catch(err => reject(err))
    })
  }

  /**
   * Create new access point model instance depending on it's type
   * @param  {string} type - access point type: one of single, double, turnstile
   * @return {SingleAccessPointModel|DoubleAccessPointModel|TurnstileAccessPointModel|TurnstileWithCardBoxAccessPointModel|MantrapAccessPointModel}      new model instance
   */
  static createNew(type) {
    switch (type) {
      case 'single': return new SingleAccessPointModel()
      case 'double': return new DoubleAccessPointModel()
      case 'turnstile': return new TurnstileAccessPointModel()
      case 'turnstile_with_card_box': return new TurnstileWithCardBoxAccessPointModel()
      case 'mantrap': return new MantrapAccessPointModel()
      case 'barrier': return new BarrierAccessPointModel()
      case 'lift': return new LiftAccessPoint()
      default: return new SingleAccessPointModel()
    }
  }
}

export default AccessPointsFactory
