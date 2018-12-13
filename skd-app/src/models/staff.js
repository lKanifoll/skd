'use strict'
import m from 'mithril'
import uuid from 'uuid/v1'

let loadedStaff = []

class StaffModel {

  static addToLoaded(employee) {
    const found = loadedStaff.find((item, idx) => {
      if (item.uuid === employee.uuid) {
         loadedStaff[idx] = employee
       }
    })
    if (!found) {
      loadedStaff.push(employee)
    }
  }

  static load(uuid) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `v1/staff/${uuid}`,
        extract: xhr => { return { status: xhr.status, body: xhr.responseText } }
      }).then(res => {
        if (res.status === 200) {
          const person = new StaffModel(JSON.parse(res.body))
          StaffModel.addToLoaded(person)
          resolve(person)
        } else {
          reject(new Error(`Server responded with unexpected status ${res.status}`))
        }
      }).catch(err => {
        reject(new Error(`${JSON.parse(err.message).message}`))
      })
    })
  }

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: 'v1/staff'
      })
      .then(data => {
        loadedStaff = []
        data.forEach(person => {
          loadedStaff.push(new StaffModel(person))
        })
        resolve(loadedStaff)
      })
      .catch(err => {
        reject(new Error(`Error loading stuff: ${err.message}`))
      })
    })
  }

  /**
   * Search for staff matching one of patterns:
   * 1: surname-name-second_name*
   * 2: department*
   * @param  {object} options search parameters
   * @return {array<StaffModel>}         array of found employees
   */
  static search(options) {
    if (!options.surname && !options.department) {
      return StaffModel.loadAll()
    }
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: 'v1/staff',
        data: options,
        extract: xhr => { return { status: xhr.status, body: xhr.responseText } }
      })
      .then(res => {
        if (res.status === 200 ) {
          const data = JSON.parse(res.body)
          loadedStaff = []
          data.forEach(employee => {
            loadedStaff.push(new StaffModel(employee))
          })
          resolve(loadedStaff)
        } else {
          alert(`${res.body}`)
          let message = 'Unknown error'
          if (res.body.message) {
            message = res.body.message
          }
          reject(new Error(`Error searching for staff: ${message}`))
        }
      })
      .catch(err => {
        reject(new Error(`Error making search request: ${JSON.parse(err.message).message}`))
      })
    })
  }

  static getLoaded() {
    return loadedStaff
  }

  constructor(data) {
    if (!data) {
      this.data_ = {
        uuid: uuid(),
        name: null,
        second_name: null,
        surname: null,
        position: null,
        department: null,
        access_profile: 'нулевой доступ',
        cards: []
      }
    } else {
      this.data_ = data
    }
  }

  get uuid() { return this.data_.uuid }
  get name() { return this.data_.name }
  get second_name() { return this.data_.second_name }
  get surname() { return this.data_.surname }
  get full_name() { return `${this.data_.surname} ${this.data_.name} ${this.data_.second_name}` }
  get position() { return this.data_.position }
  get department() { return this.data_.department }
  get access_profile() { return this.data_.access_profile }
  get cards() { return this.data_.cards}

  set uuid(newValue) { this.data_.uuid = newValue }
  set name(newValue) { this.data_.name = newValue }
  set second_name(newValue) { this.data_.second_name = newValue }
  set surname(newValue) { this.data_.surname = newValue }
  set full_тame(newFullName) { [this.data_.surname, this.data_.second_name, this.data_.name] = newFullName.split(' ') }
  set position(newPosition) { this.data_.position = newPosition }
  set department(newDepartment) { this.data_.department = newDepartment }
  set access_profile(newProfile) { this.data_.access_profile = newProfile }

  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: 'v1/staff',
        useBody: true,
        data: this.data_
      }).then(() => {
        StaffModel.addToLoaded(this)
        resolve()
      }).catch(err => {
        reject(err)
      })
    })
  }

  save() {
    return m.request({
      method: 'PUT',
      url: `v1/staff/${this.uuid}`,
      useBody: true,
      data: this.data_
    }).then(() => {
      return
    }).catch(err => {
      return Promise.reject(err)
    })
  }

  addCard(code) {
    if (code) {
      this.data_.cards.push(parseInt(code))
    }
  }

  hasCard(code) {
    if (this.data_.cards.find(card => { return card === code })) {
      return true
    } else {
      return false
    }
  }

}

export default StaffModel
