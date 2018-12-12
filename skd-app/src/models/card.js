'use strict'
import m from 'mithril'

let loadedCards = []

class CardModel {
  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: 'v1/cards'
      }).then(data => {
        loadedCards = []
        data.forEach(item => {
          loadedCards.push(new CardModel(item))
        })
        resolve(loadedCards)
      }).catch(err => {
        return new Error(err)
      })
    })
  }

  static load(code) {
    return new Promise(resolve => {
      m.request({
        method: 'GET',
        url: `v1/cards/${code}`,
        extract: xhr => { return { status: xhr.status, body: JSON.parse(xhr.responseText) } }
      })
        .then(res => {
          if (res.status === 200) {
            const loaded = new CardModel(res.body)
            CardModel.addToLoaded(loaded)
            resolve(loaded)
          } else {
            reject(new Error(`Server responded with status: ${res.status}`))
          }
        }).catch(err => { return new Error(err) })
    })
  }

  static addToLoaded(card) {
    const found = loadedCards.find((item, idx) => {
      if (item.code === card.code) {
         loadedCards[idx] = card
         return true
       }
       return false
    })
    if (!found) {
      loadedCards.push(card)
    }
  }

  static getLoadedCards() {
    return loadedCards
  }

  constructor(data) {
    if (data) {
      this.code_ = data.code
      this.privilege_ = data.privilege
      this.comment_ = data.comment
      this.userUuid_ = data.user_uuid
    } else {
      this.code_ = 0
      this.privilege_ = null
      this.comment_ = null
      this.userUuid_ = ''
    }
  }

  get code() { return this.code_ }
  get privilege() { return this.privilege_ }
  get comment() { return this.comment_ }
  get user_uuid() { return this.userUuid_ }
  get description() {
    const desc = `${this.code_} уровень ${this.privilege_}`
    if (this.comment_ && this.comment_ != '') {
      return `${desc}: ${this.comment_}`
    } else {
      return desc
    }
  }

  set code(value) { this.code_ = parseInt(value) }
  set privilege(value) { this.privilege_ = parseInt(value) }
  set comment(value) { this.comment_ = value }
  set user_uuid(value) { this.userUuid_ = value }

  json() {
    return {
      code: this.code_,
      privilege: this.privilege_,
      comment: this.comment_,
      user_uuid: this.userUuid_
    }
  }

  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: 'v1/cards',
        data: this.json()
      }).then(() => {
        CardModel.addToLoaded(this)
        resolve(this)
      }).catch(err => {
        reject(err)
      })
    })
  }

  save() {
    return new Promise((resolve, reject) => {
      resolve()
      // m.request({ method })
    })
  }
}

export default CardModel
