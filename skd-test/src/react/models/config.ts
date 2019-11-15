import { remote } from 'electron'
import * as request_type from 'request'
const request: typeof request_type = remote.require('request')

class ConfigModel {
  private host_: string = '172.16.30.88'
  private login_: string = 'super'
  private password_: string = 'abc12345'

  get host() { return this.host_ }
  get login() { return this.login_ }
  get password() { return this.password_ }

  set host(value: string) { this.host_ = value }
  set login(value: string) { this.login_ = value }
  set password(value: string) { this.password_ = value }

  public getToken(): Promise<string> {
    return new Promise<string>((resolve, reject) => {

      const options = {
        url: 'https://' + this.host + '/api/v1/login',
        headers: [{ name: 'content-type', value: 'application/json' }],
        json: { login: this.login, password: this.password },
        rejectUnauthorized: false
      }

      request.post(options, (err: any, response: any, body: any) => {
        if (err) { return reject(new Error(`Error getting access token: ${err.message}`)) }
        try {
          if (response.statusCode === 200) {
            resolve(body.token)
          } else {
            reject(new Error(`Error logging in with status ${response.statusCode}: ${body.message}`))
          }
        } catch (err) {
          reject(new Error(`Error handling token HTTPS response: ${err.message}`))
        }
      })
    })
  }
}

export default ConfigModel
