import { remote } from 'electron'
import * as request_type from 'request'
const request: typeof request_type = remote.require('request')
import ConfigModel from '../models/config'
import { setAuthToken } from '../redux/actions'

export default class AuthService {
  private static token_: string = ''

  static get token() { return this.token_ }

  public static authenticate(config: ConfigModel, dispatch: Function): Promise<string> {
    return new Promise<string>((resolve, reject) => {

      const options = {
        url: 'https://' + config.host + '/api/v1/login',
        headers: [{ name: 'content-type', value: 'application/json' }],
        json: { login: config.login, password: config.password },
        rejectUnauthorized: false
      }

      request.post(options, (err: any, response: any, body: any) => {
        if (err) {
          this.token_ = ''
          dispatch(setAuthToken(''))
          reject(new Error(`Error getting access token: ${err.message}`))
        }

        try {
          if (response.statusCode === 200) {
            this.token_ = body.token
            dispatch(setAuthToken(body.token))
            resolve(body.token)
          } else {
            this.token_ = ''
            dispatch(setAuthToken(''))
            reject(new Error(`Error logging in with status ${response.statusCode}: ${body.message}`))
          }
        } catch (err) {
          reject(new Error(`Error handling token HTTPS response: ${err.message}`))
        }
      })
    })
  }
}
