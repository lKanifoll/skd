'use strict'
import m from 'mithril'
import jwt from 'jsonwebtoken'

let authData = {}

class AuthService {
  static get token() {
    if (!authData.token) {
      this.readLocalToken()
    }

    return authData.token
  }

  static getAuthInfo() {
    return authData
  }

  static readLocalToken() {
    authData = {}
    const token = localStorage.getItem('token')
    if (token && token !== 'null') {
      const decoded = jwt.decode(token)

      // Check if token not expired yet
      if (new Date(decoded.exp*1000) > Date.now()) {
        authData = {
          login: decoded.login,
          role: decoded.role,
          expires: decoded.exp,
          token: token
        }
      }
    }
  }

  static authenticate(login, password) {
    return new Promise((resolve, reject) => {
      this.readLocalToken()

      if (authData.token) {
        resolve(authData)
      }

      m.request({
        method: 'POST',
        url: '/api/v1/login',
        data: { login, password },
        extract: xhr => {
          const res = JSON.parse(xhr.responseText)
          if (xhr.status !== 200) {
            const err = new Error(res.message)
            err.status = xhr.status
            throw err
          }

          return res
        }
      })
        .then(data => {
          localStorage.setItem('token', data.token)
          const decoded = jwt.decode(data.token)
          authData = {
            login: decoded.login,
            role: decoded.role,
            expires: decoded.exp,
            token: data.token
          }
          resolve(authData)
        })
        .catch(err => reject(err))
    })
  }

  static logout() {
    authData = {}
    localStorage.removeItem('token')
  }
}

export default AuthService
