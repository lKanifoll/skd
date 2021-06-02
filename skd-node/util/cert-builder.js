/**
 * Certificate builder module
 * @module util/cert-builder
 * @see CertBuilder
 */

const pem = require('pem')
const fs = require('fs')
const path = require('path')
const config = require('config')
const os = require('os')
const intel = require('intel')

const log = intel.getLogger('REST.CERT_BUILDER')
let key = ''
let cert = ''
let caKey = ''

/**
 * @class CertBuilder implementes SSL certificates creator
 * @alias CertBuilder
 */
class CertBuilder {

  /** @type {string} */
  static get key() { return key }

  /** @type {string} */
  static get certificate() { return cert }

  /** @type {string} */
  static get ca_key() { return caKey }

  /** @type {string} */
  static get secret() { return (key || caKey || 'chaosphere') }

  /**
   * Read CA key and certificate
   * @return {Promise<object>} read key and cert
   */
  static async readCa() {
    const key = await new Promise((resolve, reject) => {
      fs.readFile(path.join(__dirname, '../cert/ca.key'), (err, data) => {
        if (err) { reject(new Error(`Error reading CA key: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    caKey = key

    const cert = await new Promise((resolve, reject) => {
      fs.readFile(path.join(__dirname, '../cert/ca.crt'), (err, data) => {
        if (err) { reject(new Error(`Error reading CA certificate: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    return { key, cert }
  }

  /**
   * Get current IP address
   * @return {string} - current ip address or empty string
   */
  static getIp() {
    const list = os.networkInterfaces()

    const iface = Object.keys(list).find(name => name === config.network_iface_name)
    let eth0 = iface ? list[iface].find(data => data.family === 'IPv4' && data.address.indexOf('169.254.') !== 0) : null
    // Link local ?
    if (!eth0 && iface) {
      eth0 = list[iface].find(data => data.family === 'IPv4')
    }

    if (!eth0) {
      return ''
    }

    return eth0.address
  }

  /**
   * Create certificate CSR
   * @param  {string[]} altNames - alt names
   * @return {object}          CSR and key
   */
  static createCsr(altNames) {
    return new Promise((resolve, reject) => {
      pem.createCSR({
        country: 'RU',
        state: 'Moscow',
        locality: 'Moscow',
        organization: 'Rubezh',
        commonName: 'STR20-IP',
        altNames
      }, (err, data) => {
        if (err) { reject(new Error(`Error generating CSR: ${err.message}`)) }
        else { resolve(data) }
      })
    })
  }

  static async readServerCert() {
    const key = await new Promise((resolve, reject) => {
      fs.readFile(path.join(process.cwd(), config.server_key_path), (err, data) => {
        if (err) { reject(new Error(`Error reading server key: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    const cert = await new Promise((resolve, reject) => {
      fs.readFile(path.join(process.cwd(), config.server_cert_path), (err, data) => {
        if (err) { reject(new Error(`Error reading server certificate: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    return { key, cert }
  }

  static saveServerCert(key, cert) {
    fs.writeFile(path.join(process.cwd(), config.server_key_path), key, err => {
      if (err) { log.error(`Error writing server key: ${err.message}`) }
      else {
        fs.writeFile(path.join(process.cwd(), config.server_cert_path), cert, err => {
          if (err) { log.error(`Error writing server certificate: ${err.message}`) }
        })
      }
    })
  }

  /**
   * Create server certificate signed by CA
   * @return {object} key and certificate
   */
  static async createCert() {
    const ip = this.getIp()

    try {
      const old = await this.readServerCert()
      const info = await new Promise((resolve, reject) => {
        pem.readCertificateInfo(old.cert, (err, data) => {
          if (err) { reject(err) }
          else { resolve(data) }
        })
      })

      const valid = await new Promise((resolve, reject) => pem.checkCertificate(old.cert, (err, res) => {
        if (err) { reject(err) } else { resolve(res) }
      }))

      if (!valid || Date.now() < info.validity.start || Date.now() > info.validity.end || (ip && !info.san.ip.find(item => item === ip))) {
        log.info(`Creating new certificate`)
      } else {
        log.info(`Read old certificate. OK`)
        key = old.key
        cert = old.cert
        return old
      }
    } catch (err) {
      log.warn(`Error reading old server certificate: ${err.message}, creating new`)
    }

    const ca = await this.readCa()
    const csrData = await this.createCsr(ip ? [ip] : undefined)

    return new Promise((resolve, reject) => {
      pem.createCertificate({
        serviceCertificate: ca.cert,
        serviceKey: ca.key,
        serviceKeyPassword: config.ca_password,
        clientKey: csrData.clientKey,
        csr: csrData.csr,
        altNames: ip ? [ip] : undefined,
        days: 398
      }, (err, data) => {
        if (err) { reject(new Error(`Error generating certificate: ${err.message}`)) }
        else {
          key = data.clientKey
          cert = data.certificate
          this.saveServerCert(data.clientKey, data.certificate)
          resolve({ cert: data.certificate, key: data.clientKey })
        }
      })
    })
  }
}

module.exports = CertBuilder
