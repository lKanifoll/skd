import { remote } from 'electron'
import * as request_type from 'request'
const request: typeof request_type = remote.require('request')
import AuthService from '../../services/auth'

export interface AccessPointData {
  uuid: string
  type: string
  name: string
  reader?: string
  side_a_reader?: string
  side_b_reader?: string
  side_a_card_box_reader?: string
  side_b_card_box_reader?: string
}

export class AccessPointModel {
  protected data_: AccessPointData = { uuid: '', type: '', name: '' }

  public static loadAll(host: string): Promise<AccessPointModel[]> {
    return new Promise((resolve, reject) => {
      const options = {
        url: 'https://' + host + '/api/v1/access_points',
        headers: [{ name: 'content-type', value: 'application/json' }],
        auth: { bearer: AuthService.token },
        rejectUnauthorized: false
      }

      request.get(options, (err, response, body) => {
        if (err) { return reject(new Error(`Error loading access points: ${err.message}`)) }
        const data = JSON.parse(body)
        if (response.statusCode === 200) {
          resolve(data.map((point: AccessPointData) => new AccessPointModel(point)))
        } else {
          reject(new Error(`Error loading access points with status ${response.statusCode}: ${body.message}`))
        }
      })
    })
  }

  constructor(data: AccessPointData) {
    this.data_ = data
  }

  get uuid(): string { return this.data_.uuid }
  get name(): string { return this.data_.name }
  get type(): string { return this.data_.type }
  get reader(): string | undefined { return this.data_.reader }
  get side_a_reader(): string | undefined { return this.data_.side_a_reader }
}
