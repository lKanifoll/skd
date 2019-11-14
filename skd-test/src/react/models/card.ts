import { remote } from 'electron'
import * as request_types from 'request'
const request: typeof request_types = remote.require('request')
import AuthService from '../services/auth'

interface CardModelData {
  code: string,
  privilege: number,
  expire: number,
  comment?: string
}

class CardModel {
  private data_: CardModelData = { code: '', privilege: 0, expire: 0 }

  static async loadAll(host: string) : Promise<CardModel[]> {
    const cards: CardModel[] = []

    for (let page = 0; page < 3; ++page) {
      const options = {
        url: 'https://' + host + '/api/v1/cards',
        qs: { page, page_size: 50 },
        auth: { bearer: AuthService.token },
        rejectUnauthorized: false
      }

      const res: CardModel[] = await new Promise<CardModel[]>((resolve, reject) => {
        request.get(options, (err, response, body) => {
          if (err) { return reject(new Error(`Error loading cards: ${err.message}`)) }
          const data = JSON.parse(body)
          if (response.statusCode === 200) {
            resolve(data.map((card: CardModelData) => new CardModel(card)))
          } else {
            reject(new Error(`Error loading cards with code ${response.statusCode}: ${data.message ? data.message : body}`))
          }
        })
      })

      cards.push(...res)
    }

    return cards
  }

  constructor(data: CardModelData) {
    this.data_ = data
  }

  get code(): string { return this.data_.code }
  get privilege(): number { return this.data_.privilege }
  get expire(): number { return this.data_.expire }
  get comment(): string { return this.data_.comment || '' }
}

export default CardModel
