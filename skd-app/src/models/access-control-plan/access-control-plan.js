/**
 * AccessControlPlan model module
 * @module models/access-control-plan
 * @see AccessControlPlanModel
 */

import { v1 as genUuid } from 'uuid'
import BasicModel from '../basic-model'

/**
 * @class AccessControlPlanModel represents access control plan with image and markers
 * @extends BasicModel
 * @alias AccessControlPlanModel
 */
class AccessControlPlanModel extends BasicModel {
  static get API_PATH() { return '/api/v1/access_control_plans' }

  constructor(data = {}) {
    super(data)
    this.data_ = {
      uuid: data.uuid || genUuid(),
      building: data.building || '',
      floor: data.floor || '',
      image: data.image || '',
      naturalWidth: data.naturalWidth || 1,
      naturalHeight: data.naturalHeight || 1,
      // markers: data.markers || ''
      markers: data.markers || []
    }
  }

  get uuid() { return this.data_.uuid }

  get building() { return this.data_.building }

  get floor() { return this.data_.floor }

  get image() { return this.data_.image }

  get naturalWidth() { return this.data_.naturalWidth }

  get naturalHeight() { return this.data_.naturalHeight }

  get markers() { return this.data_.markers }

  set uuid(value) { this.data_.uuid = value }

  set building(value) { this.data_.building = value }

  set floor(value) { this.data_.floor = value }

  set image(value) { this.data_.image = value }

  set naturalWidth(value) { this.data_.naturalWidth = value }

  set naturalHeight(value) { this.data_.naturalHeight = value }

  set markers(value) { this.data_.markers = value }
}

export default AccessControlPlanModel
