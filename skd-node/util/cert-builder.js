const pem = require('pem')
const fs = require('fs')
const path = require('path')
const config = require('config')
const os = require('os')

class CertBuilder {
  static async readCa() {
    const key = await new Promise((resolve, reject) => {
      fs.readFile(path.join(process.cwd(), 'cert/ca.key'), (err, data) => {
        if (err) { reject(new Error(`Error reading CA key: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    const cert = await new Promise((resolve, reject) => {
      fs.readFile(path.join(process.cwd(), 'cert/ca.crt'), (err, data) => {
        if (err) { reject(new Error(`Error reading CA certificate: ${err.message}`)) }
        else { resolve(data.toString()) }
      })
    })

    return { key, cert }
  }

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

  static async createCert() {
    const ca = await this.readCa()
    const ip = this.getIp()
    const csrData = await this.createCsr(ip ? [ip] : undefined)

    return new Promise((resolve, reject) => {
      pem.createCertificate({
        serviceCertificate: ca.cert,
        serviceKey: ca.key,
        serviceKeyPassword: config.ca_password,
        clientKey: csrData.clientKey,
        csr: csrData.csr,
        altNames: ip ? [ip] : undefined
      }, (err, data) => {
        if (err) { reject(new Error(`Error generating certificate: ${err.message}`)) }
        else { resolve({ cert: data.certificate, key: data.clientKey }) }
      })
    })
  }
}

module.exports = CertBuilder
