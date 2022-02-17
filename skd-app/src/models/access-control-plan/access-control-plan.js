/**
 * AccessControlPlan model module
 * @module models/access-control-plan
 * @see AccessControlPlanModel
 */

import { v1 as genUuid } from 'uuid'
import m from 'mithril'
import AuthService from '../../services/auth'
import Util from '../../utils/util'
import BasicModel from '../basic-model'
import MarkerModel from './marker'
import PlanImageModel from './plan-image'

/**
 * @class AccessControlPlanModel represents access control plan with image and markers
 * @extends BasicModel
 * @alias AccessControlPlanModel
 */
class AccessControlPlanModel extends BasicModel {
  static get API_PATH() { return '/api/v1/access_control_plans' }

  /**
   * Load all models from server
   * @return {Promise<BasicModel[]>} promise with array of loaded models
   */
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: this.API_PATH,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(models => resolve(models.map(model => {
          if (model.markers) { model.markers = JSON.parse(model.markers) }
          return new this(model)
        })))
        .catch(err => reject(err))
    })
  }

  /**
   * Load model from server by id
   * @param  {number|string} id - model id
   * @return {Promise<BasicModel>}      loaded model or error
   */
  static load(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `${this.API_PATH}/${id}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          if (data.markers) { data.markers = JSON.parse(data.markers) }
          return resolve(new this(data))
        })
        .catch(err => reject(err))
    })
  }

  constructor(data = {}) {
    super(data)
    this.data_ = {
      uuid: data.uuid || genUuid(),
      building: data.building || '',
      floor: data.floor || '',
      naturalWidth: data.naturalWidth || 1,
      naturalHeight: data.naturalHeight || 1,
      markers: data.markers || {}
    }

    /**  key: AccessPoint.uuid, value: MarkerModel */
    this.mMarkerModels_ = new Map()
    const markers = this.data_.markers

    const pointUuids = Object.keys(markers)
    if (pointUuids.length) {
      pointUuids.forEach(pointUuid => {
        this.mMarkerModels_.set(pointUuid, new MarkerModel(markers[pointUuid]))
      })
    }
  }

  get uuid() { return this.data_.uuid }

  get building() { return this.data_.building }

  get floor() { return this.data_.floor }

  get naturalWidth() { return this.data_.naturalWidth }

  get naturalHeight() { return this.data_.naturalHeight }

  get mMarkers() { return this.mMarkerModels_ }

  set uuid(value) { this.data_.uuid = value }

  set building(value) { this.data_.building = value }

  set floor(value) { this.data_.floor = value }

  set naturalWidth(value) { this.data_.naturalWidth = value }

  set naturalHeight(value) { this.data_.naturalHeight = value }

  getMarker(pointUuid) { return this.mMarkerModels_.get(pointUuid) }

  addMarker(markerData) {
    const newMarkerModel = new MarkerModel(markerData)
    this.mMarkerModels_.set(newMarkerModel.pointUuid, newMarkerModel)
    return newMarkerModel
  }

  deleteMarker(pointUuid) {
    this.mMarkerModels_.delete(pointUuid)
  }

  deleteAllMarkers() {
    this.mMarkerModels_.clear()
  }

  clear() {
    this.deleteAllMarkers()
    this.naturalHeight = 1
    this.naturalWidth = 1
  }

  /**
   * Create new model instance on server
   * @return {Promise} empty promise
   */
  create() {
    this.updateMarkersData_()
    const jsonString = JSON.stringify(this.data_.markers)
    this.data_.markers = jsonString

    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: this.constructor.API_PATH,
        data: this.data_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          this.data_.markers = JSON.parse(jsonString)
          return resolve()
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Save model update on server
   * @return {Promise} empty promise
   */
  save() {
    this.updateMarkersData_()
    const jsonString = JSON.stringify(this.data_.markers)
    this.data_.markers = jsonString

    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `${this.constructor.API_PATH}/${this.id}`,
        data: this.data_,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          this.data_.markers = JSON.parse(jsonString)
          return resolve()
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Delete model with image from server
   * @return {Promise} empty promise
   */
  delete() {
    PlanImageModel.deleteWithoutLoad(this.uuid)
      .catch(err => { if (err.status !== 404) { throw err } })

    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `${this.constructor.API_PATH}/${this.id}`,
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /** сделано так ибо нельзя отправлять Map на бэк, возможно надо приводить Map к Object в теле запроса или использовать объект сразу */
  updateMarkersData_() {
    const markerModels = this.mMarkerModels_

    this.data_.markers = {}
    if (markerModels.size) {
      markerModels.forEach((markerModel, pointUuid) => {
        this.data_.markers[pointUuid] = markerModel.data
      })
    }
  }
}

export default AccessControlPlanModel
