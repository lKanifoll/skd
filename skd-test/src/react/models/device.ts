import { SubdeviceData, Subdevice } from './subdevice'
import { remote } from 'electron'
import * as request_types from 'request'
const request: typeof request_types = remote.require('request')
import AuthService from '../services/auth'


interface DeviceData {
  uuid: string,
  name: string,
  controller: string,
  address: string,
  subdevices: SubdeviceData[]
}

export class Device {
  private data_: DeviceData = { uuid: '', name: '', controller: '', address: '', subdevices: [] }
  private subdevices_: Subdevice[] = []

  public load(host:string, uuid: string): Promise<Device> {
    return new Promise<Device>((resolve, reject) => {
      const options = {
        url: 'https://' + host + '/api/v1/device/' + uuid,
        auth: { bearer: AuthService.token }
      }
      request.get(options, (err, response, body) => {
        if (err) { return reject(new Error(`Error getting device ${uuid}: ${err.message}`)) }
        const data = JSON.parse(body)
        if (response.statusCode === 200) {
          resolve(new Device(data))
        } else {
          reject(new Error(`Error loading device ${uuid}: ${data.message}`))
        }
      })
    })
  }

  constructor(data: DeviceData) {
    this.data_ = data
    this.subdevices_ = data.subdevices.map(sub => new Subdevice(sub))
  }

  get uuid(): string { return this.data_.uuid }
  get address(): string { return this.data_.address }
  get subdevices(): Subdevice[] { return this.subdevices_ }
}
