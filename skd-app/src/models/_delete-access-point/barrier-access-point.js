// /**
//  * Barrier access point module
//  * @module models/access-point/barrier-access-point
//  * @see AbstractAccessPointModel
//  * @see BarrierAccessPointModel
//  * @see AccessPointsFactory
//  */
//
// import AbstractAccessPointModel from './abstract-access-point'
//
// function parseFloor(terra) {
//   if (!terra) {
//     return ''
//   }
//
//   let floor = ''
//   const num = Number.parseInt(terra.split(':', 3)[1], 10)
//   if (!Number.isNaN(num)) {
//     floor = num.toString()
//   }
//
//   return floor
// }
//
// /**
//  * @class BarrierAccessPointModel implements barrier access point
//  * @extends AbstractAccessPointModel
//  * @alias BarrierAccessPointModel
//  */
// class BarrierAccessPointModel extends AbstractAccessPointModel {
//   /**
//    * @typedef BarrierAccessPointModel.BarrierParams
//    * @type {object}
//    * @property {string} uuid           - access point ID
//    * @property {string} type           - access point type (barrier)
//    * @property {string} name           - access point name
//    * @property {number} privilege      - access point privilege level
//    * @property {string} side_a_reader
//    * @property {string} side_b_reader
//    * @property {boolean} side_a_abp    - zone controll on side a
//    * @property {boolean} side_b_abp    - zone controll on side b
//    * @property {string} side_a_terra   - zone on side a
//    * @property {string} side_b_terra   - zone on side b
//    * @property {string} side_a_sensor  - car sensor from side a
//    * @property {string} side_b_sensor  - car sensor from side b
//    * @property {string} open_sensor    - car sensor
//    * @property {string} up_lock        - relay to open barrier
//    * @property {string} down_lock      - relay to close barrier
//    * @property {string} remote_button
//    * @property {string} inside_remote_button
//    * @property {string} deny_remote_button
//    * @property {string} side_a_identification_method
//    * @property {string} side_b_identification_method
//    */
//
//   /**
//    * Create new instance of BarrierAccessPointModel
//    * @param {BarrierAccessPointModel.BarrierParams} data - raw parameters
//    */
//   constructor(data) {
//     super(data && JSON.parse(JSON.stringify(data)))
//     this.data_.type = 'barrier'
//     this.human_type_ = 'Шлагбаум'
//     this.data_.side_a_reader = ''
//     this.data_.side_b_reader = ''
//     this.data_.up_lock = ''
//     this.data_.down_lock = ''
//     this.data_.side_a_terra = ''
//     this.data_.side_b_terra = ''
//     this.data_.side_a_apb = false
//     this.data_.side_b_apb = false
//     this.data_.side_a_sensor = ''
//     this.data_.side_b_sensor = ''
//     this.data_.open_sensor = ''
//     this.data_.remote_button = ''
//     this.data_.inside_remote_button = ''
//     this.data_.deny_remote_button = ''
//
//     if (data) {
//       this.data_ = Object.assign(this.data_, data)
//     }
//
//     this.data_.side_a_identification_method = this.data_.side_a_identification_method || 'card'
//     this.data_.side_b_identification_method = this.data_.side_b_identification_method || 'card'
//
//     this.floor_ = parseFloor(this.side_a_terra) || parseFloor(this.side_b_terra)
//     if (this.side_a_terra) {
//       this.tags_.push(this.side_a_terra)
//       this.building_ = this.side_a_terra.split(':', 3)[2] || ''
//     } else {
//       this.building_ = this.side_b_terra.split(':', 3)[2] || ''
//     }
//     if (this.side_b_terra) {
//       this.tags_.push(this.side_b_terra)
//     }
//   }
//
//   /**
//    * Update access point zones tags
//    */
//   updateTags() {
//     this.tags_ = []
//     if (this.side_a_terra) {
//       this.tags_.push(this.side_a_terra)
//     }
//     if (this.side_b_terra) {
//       this.tags_.push(this.side_b_terra)
//     }
//   }
//
//   /** @type {string} */
//   get side_a_reader() {
//     return this.data_.side_a_reader
//   }
//
//   /** @type {string} */
//   get side_b_reader() {
//     return this.data_.side_b_reader
//   }
//
//   /** @type {string} */
//   get side_a_terra() {
//     return this.data_.side_a_terra
//   }
//
//   /** @type {string} */
//   get side_b_terra() {
//     return this.data_.side_b_terra
//   }
//
//   /** @type {boolean} */
//   get side_a_apb() {
//     return this.data_.side_a_apb
//   }
//
//   /** @type {boolean} */
//   get side_b_apb() {
//     return this.data_.side_b_apb
//   }
//
//   /** @type {string} */
//   get migration_path() {
//     return `${this.side_a_terra} -> ${this.side_b_terra}`
//   }
//
//   /** @type {string} */
//   get side_a_identification_method() {
//     return this.data_.side_a_identification_method
//   }
//
//   /** @type {string} */
//   get side_b_identification_method() {
//     return this.data_.side_b_identification_method
//   }
//
//   /** @type {string} */
//   get remote_button() {
//     return this.data_.remote_button
//   }
//
//   /** @type {string} */
//   get inside_remote_button() {
//     return this.data_.inside_remote_button
//   }
//
//   /** @type {string} */
//   get deny_remote_button() {
//     return this.data_.deny_remote_button
//   }
//
//   /** @type {string} */
//   get up_lock() {
//     return this.data_.up_lock
//   }
//
//   /** @type {string} */
//   get down_lock() {
//     return this.data_.down_lock
//   }
//
//   /** @type {string} */
//   get side_a_sensor() {
//     return this.data_.side_a_sensor
//   }
//
//   /** @type {string} */
//   get side_b_sensor() {
//     return this.data_.side_b_sensor
//   }
//
//   /** @type {string} */
//   get open_sensor() {
//     return this.data_.open_sensor
//   }
//
//   /** license plate recognition
//    *  @type {string} */
//   get side_a_lpr() {
//     return this.data_.side_a_lpr
//   }
//
//   /** license plate recognition
//    *  @type {string} */
//   get side_b_lpr() {
//     return this.data_.side_b_lpr
//   }
//
//   // Setters
//
//   /** @type {string} */
//   set side_a_reader(value) {
//     this.data_.side_a_reader = value
//   }
//
//   /** @type {string} */
//   set side_b_reader(value) {
//     this.data_.side_b_reader = value
//   }
//
//   /** @type {string} */
//   set side_a_terra(value) {
//     this.data_.side_a_terra = value
//     this.floor_ = parseFloor(this.side_a_terra) || parseFloor(this.side_b_terra)
//     if (!this.side_a_terra) {
//       this.building_ = this.side_b_terra.split(':', 3)[2] || ''
//     } else {
//       this.building_ = this.side_a_terra.split(':', 3)[2] || ''
//     }
//     this.updateTags()
//   }
//
//   /** @type {string} */
//   set side_b_terra(value) {
//     this.data_.side_b_terra = value
//     this.floor_ = parseFloor(this.side_a_terra) || parseFloor(this.side_b_terra)
//     if (!this.side_a_terra) {
//       this.building_ = this.side_b_terra.split(':', 3)[2] || ''
//     }
//     this.updateTags()
//   }
//
//   /** @type {boolean} */
//   set side_a_apb(value) {
//     this.data_.side_a_apb = value
//   }
//
//   /** @type {boolean} */
//   set side_b_apb(value) {
//     this.data_.side_b_apb = value
//   }
//
//   /** @type {string} */
//   set side_a_identification_method(value) {
//     this.data_.side_a_identification_method = value
//   }
//
//   /** @type {string} */
//   set side_b_identification_method(value) {
//     this.data_.side_b_identification_method = value
//   }
//
//   /** @type {string} */
//   set remote_button(value) {
//     this.data_.remote_button = value
//   }
//
//   /** @type {string} */
//   set inside_remote_button(value) {
//     this.data_.inside_remote_button = value
//   }
//
//   /** @type {string} */
//   set deny_remote_button(value) {
//     this.data_.deny_remote_button = value
//   }
//
//   /** @type {string} */
//   set up_lock(value) {
//     this.data_.up_lock = value
//   }
//
//   /** @type {string} */
//   set down_lock(value) {
//     this.data_.down_lock = value
//   }
//
//   /** @type {string} */
//   set side_a_sensor(value) {
//     this.data_.side_a_sensor = value
//   }
//
//   /** @type {string} */
//   set side_b_sensor(value) {
//     this.data_.side_b_sensor = value
//   }
//
//   /** @type {string} */
//   set open_sensor(value) {
//     this.data_.open_sensor = value
//   }
//
//   /** license plate recognition
//    *  @type {string} */
//   set side_a_lpr(value) {
//     if (!value) {
//       delete this.data_.side_a_lpr
//     } else {
//       this.data_.side_a_lpr = value
//     }
//   }
//
//   /** license plate recognition
//    *  @type {string} */
//   set side_b_lpr(value) {
//     if (!value) {
//       delete this.data_.side_b_lpr
//     } else {
//       this.data_.side_b_lpr = value
//     }
//   }
// }
//
// export default BarrierAccessPointModel
