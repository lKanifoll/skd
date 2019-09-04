/**
 * Access card model module
 * @module models/card
 * @see CardModel
 * @see StaffModel
 */

'use strict'
import m from 'mithril'
import AuthService from '../services/auth'
import Util from '../util'

let loadedCards = []

/**
 * @class CardModel implementes access card
 * @alias CardModel
 */
class CardModel {

  /**
   * @typedef CardModel.CardParameters
   * @type {object}
   * @property {number} code      - card code
   * @property {number} privilege - card access privilege
   * @property {string} comment   - card description string
   * @property {string} user_uuid - card user
   */

   /**
    * @typedef CardModel.SearchResults
    * @type {object}
    * @property {number} cursor      - next card id in cards list to continue search
    * @property {CardModel[]} cards  - found cards
    * @property {number} [count]     - overall search results count (if cursor was not specified e.g. first search)
    */

  /**
   * Loading/searching page size
   * @type {number}
   */
  static get PAGE_SIZE() { return 15 }

  /**
   * Load all cards from server. Loaded cards cached
   * @param  {number} id - page id to load
   * @return {Promise<CardModel[]>} promise with array of loaded cards or error
   */
  static loadPage(id) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/cards',
        data: { page: id, page_size: CardModel.PAGE_SIZE },
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(data => {
          loadedCards = []
          data.forEach(item => {
            loadedCards.push(new CardModel(item))
          })
          resolve(loadedCards)
        })
        .catch(err => { reject(err) })
    })
  }

  /**
   * Search for cards by substring of card code
   * @param  {string} query  - search query
   * @param  {number} [cursor] - search cursor
   * @return {Promise<CardModel.SearchResults}        search results
   */
  static search(query, cursor) {
    const req = { search_query: query, page_size: CardModel.PAGE_SIZE }
    if (cursor) { req.cursor = cursor }

    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/cards/search`,
        data: req,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => {
        if (data.cards.length) { data.cards = data.cards.map(card => new CardModel(card)) }
        resolve(data)
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Load card from server by code
   * @param  {number} code - card code
   * @return {Promise<CardModel>}      loaded card or error
   */
  static load(code) {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/cards/${code}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => {
        const loaded = new CardModel(data)
        CardModel.addToLoaded(loaded)
        resolve(loaded)
      })
      .catch(err => reject(err))
    })
  }

  /**
   * Get cards count
   * @return {Promise<number>} promise with overall cards count
   */
  static count() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: `/api/v1/cards/count`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(data => resolve(data.count))
      .catch(err => reject(err))
    })
  }

  /**
   * Add card to cache
   * @param {CardModel} card card to save in cache
   */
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

  /**
   * Get cached cards
   * @return {array<CardModel>} loaded cards cache
   */
  static getLoadedCards() {
    return loadedCards
  }

  /**
   * Create new card model instance
   * @param {CardModel.CardParameters} data - card parameters
   */
  constructor(data) {
    this.deleted_ = false
    if (data) {
      this.code_ = parseInt(data.code, 10)
      this.privilege_ = data.privilege
      this.comment_ = data.comment
      this.userUuid_ = data.user_uuid
    } else {
      this.code_ = null
      this.privilege_ = null
      this.comment_ = ''
      this.userUuid_ = ''
    }
  }

  /** @type {number} */
  get code() { return this.code_ }
  /** @type {number} */
  get privilege() { return this.privilege_ }
  /** @type {string} */
  get comment() { return this.comment_ }
  /** @type {string} */
  get user_uuid() { return this.userUuid_ }
  /** @type {string} */
  get description() {
    const desc = `${this.code_} уровень ${this.privilege_}`
    if (this.comment_ && this.comment_ != '') {
      return `${desc}: ${this.comment_}`
    } else {
      return desc
    }
  }
  /** @type {boolean} */
  get deleted() { return this.deleted_ }

  /** @type {string} */
  set user_uuid(value) { this.userUuid_ = value }
  /** @type {number} */
  set code(value) {
    const code = parseInt(value, 10)
    if (isNaN(code)) { this.code_ = null }
    else { this.code_ = code }
  }
  /** @type {number} */
  set privilege(value) {
    const privilege = parseInt(value, 10)
    if (isNaN(privilege)) { this.privilege_ = null }
    else { this.privilege_ = privilege }
  }
  /** @type {string} */
  set comment(value) { this.comment_ = value }

  /**
   * Convert to JSON object
   * @return {object} JSON card representation sutable for server requests
   */
  json() {
    return {
      code: this.code_,
      privilege: this.privilege_,
      comment: this.comment_,
      user_uuid: this.userUuid_
    }
  }

  /**
   * Add new card to system
   * @return {Promise<CardModel>} promise with this
   */
  create() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'POST',
        url: '/api/v1/cards',
        data: this.json(),
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => {
          CardModel.addToLoaded(this)
          this.deleted_ = false
          resolve(this)
        })
        .catch(err => reject(err))
    })
  }

  /**
   * Save card data
   * @return {Promise} empty promise
   */
  save() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'PUT',
        url: `/api/v1/cards/${this.code_}`,
        data: this.json(),
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(() => resolve())
        .catch(err => reject(err))
    })
  }

  /**
   * Delete card from system
   * @return {Promise} empty promise
   */
  delete() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'DELETE',
        url: `/api/v1/cards/${this.code_}`,
        headers: { 'Authorization': `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
      .then(() => {
        loadedCards = loadedCards.filter(card => { return card.code !== this.code })
        this.deleted_ = true
        resolve()
      })
      .catch(err => reject(err))
    })
  }
}

export default CardModel
