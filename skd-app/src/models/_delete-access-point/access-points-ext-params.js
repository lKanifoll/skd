// import m from 'mithril'
// import AuthService from '../../services/auth'
// import Util from '../../utils/util'
//
// export default class ApExtParams {
//   static load() {
//     return new Promise((resolve, reject) => {
//       m.request({
//         method: 'GET',
//         url: '/api/v1/access_points/ext_parameters',
//         headers: { Authorization: `Bearer ${AuthService.token}` },
//         extract: Util.extractor
//       })
//         .then(data => resolve(new ApExtParams(data)))
//         .catch(err => reject(err))
//     })
//   }
//
//   static load_sections() {
//     return new Promise((resolve, reject) => {
//       m.request({
//         method: 'GET',
//         url: '/api/v1/access_points/ext_parameters/sections',
//         headers: { Authorization: `Bearer ${AuthService.token}` },
//         extract: Util.extractor
//       })
//         .then(data => resolve(data))
//         .catch(err => reject(err))
//     })
//   }
//
//   constructor(data) {
//     if (!data) {
//       this.descriptions_ = []
//       this.object_ = {}
//       this.empty_ = true
//     } else {
//       this.descriptions_ = data.descriptions
//       delete data.descriptions
//       this.object_ = data
//       this.empty_ = !Object.keys(this.object_).length
//     }
//   }
//
//   get params_object() { return this.object_ }
//
//   get descriptions() { return this.descriptions_ }
//
//   get empty() { return this.empty_ }
// }
