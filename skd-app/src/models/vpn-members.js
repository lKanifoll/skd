import m from 'mithril'
import Util from '../utils/util'
import AuthService from '../services/auth'

class VpnMember {
  constructor(data) {
    this.serial_ = data.serial
    this.address_ = data.address
    this.online_ = data.online
  }

  static loadAll() {
    return new Promise((resolve, reject) => {
      m.request({
        method: 'GET',
        url: '/api/v1/vpn/members',
        headers: { Authorization: `Bearer ${AuthService.token}` },
        extract: Util.extractor
      })
        .then(res => {
          const members = res.vpn_members.map(member => new VpnMember(member))
          members.sort((a, b) => (a.serial < b.serial ? -1 : 1))
          resolve({ members, self: res.self })
        })
        .catch(err => reject(err))
    })
  }

  get serial() { return this.serial_ }
}

export default VpnMember
