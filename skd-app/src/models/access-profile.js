/**
 * Access profile model
 * @module models/access-profile
 */

'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'
import AuthService from '../services/auth'

export default class AccessProfileModel {
  static loadAll() {
    return m.request({
      method: 'GET',
      url: '/api/v1/access_profiles',
      headers: { 'Authorization': `Bearer ${AuthService.token}` }
    })
      .then(data => {
        const ret = []
        data.forEach(profile => { ret.push(new AccessProfileModel(profile)) })
        return Promise.resolve(ret)
      })
      .catch(err => {
        return Promise.reject(new Error(`Error getting access profiles: ${err}`))
      })
  }

  static loadById(uuid) {
    return m.request({
      method: 'GET',
      url: `/api/v1/access_profiles/${uuid}`,
      headers: { 'Authorization': `Bearer ${AuthService.token}` }
    })
      .then(data => {
        return Promise.resolve(new AccessProfileModel(data))
      })
      .catch(err => {
        return Promise.reject(new Error(`Error loading access profile ${uuid}: ${err}`))
      })
  }

  constructor(data) {
    if (data) {
      this.data_ = data
    } else {
      this.data_ = {
        uuid: uuid(),
        name: null,
        access_points: []
      }
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get access_points() { return this.data_.access_points }

  set name(value) { this.data_.name = value }
  // set access_points(value) { this.data_.access_points = value }

  setAccessPointSchedule(pointUuid, scheduleUuid) {
    const found = this.data_.access_points.find(point => point.uuid === pointUuid )
    if (found) {
      found.schedule_uuid = scheduleUuid
    }
  }

  getAccessPointSchedule(uuid) {
    const found = this.data_.access_points.find(point => point.uuid === uuid )
    if (found) { return found.schedule_uuid } else { return null }
  }

  addAccessPoint(pointUuid, scheduleUuid) {
    const found = this.data_.access_points.find(point => point.uuid === uuid)
    if (found) {
      found.schedule_uuid = scheduleUuid
    } else {
      this.data_.access_points.push({ uuid: pointUuid, schedule_uuid: scheduleUuid })
    }
  }

  clearAccessPoints() {
    this.data_.access_points = []
  }

  save() {
    return m.request({
      method: 'PUT',
      url: `/api/v1/access_profiles/${this.uuid}`,
      data: this.data_,
      headers: { 'Authorization': `Bearer ${AuthService.token}` }
    })
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error putting access profile: ${err}`))
      })
  }

  create() {
    return m.request({
      method: 'POST',
      url: '/api/v1/access_profiles',
      data: this.data_,
      headers: { 'Authorization': `Bearer ${AuthService.token}` }
    })
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error posting access profile: ${err}`))
      })
  }

  delete() {
    return m.request({
      method: 'DELETE',
      url: `/api/v1/access_profiles/${this.uuid}`,
      headers: { 'Authorization': `Bearer ${AuthService.token}` }
    })
      .then(() => {
        return Promise.resolve()
      })
      .catch(err => {
        return Promise.reject(new Error(`Error deleting access profile: ${err}`))
      })
  }
}
