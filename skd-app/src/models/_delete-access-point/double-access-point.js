// /**
//  * Double access point model module
//  * @module models/access-point/double-access-point
//  * @see DoubleAccessPointModel
//  * @see AbstractAccessPointModel
//  * @see AccessPointsFactory
//  */
// import AbstractAccessPointModel from './abstract-access-point'
//
// function parseFloor(terra) {
//   if (!terra) { return '' }
//
//   let floor = ''
//   const num = Number.parseInt(terra.split(':', 3)[1], 10)
//   if (!Number.isNaN(num)) { floor = num.toString() }
//
//   return floor
// }
//
// /**
//  * DoubleAccessPointModel implementes double sided access point model
//  * @extends AbstractAccessPointModel
//  * @alias DoubleAccessPointModel
//  */
// class DoubleAccessPointModel extends AbstractAccessPointModel {
//   /**
//    * @typedef DoubleAccessPointModel.DoubleParams
//    * @type {object}
//    * @property {string} uuid                - access point ID
//    * @property {string} type                - access point type (barrier)
//    * @property {string} name                - access point name
//    * @property {number} privilege           - access point privilege level
//    * @property {string} side_a_reader
//    * @property {string} side_b_reader
//    * @property {boolean} side_a_abp         - zone controll on side a
//    * @property {boolean} side_b_abp         - zone controll on side b
//    * @property {string} side_a_terra        - zone on side a
//    * @property {string} side_b_terra        - zone on side b
//    * @property {string} side_a_open_sensor
//    * @property {string} side_b_open_sensor
//    * @property {string} side_a_identification_method
//    * @property {string} side_b_identification_method
//    * @property {string} remote_button
//    * @property {string} lock
//    */
//
//   /**
//    * Create new DoubleAccessPointModel instance from raw data
//    * @param {DoubleAccessPointModel.DoubleParams} data - raw data
//    */
//   constructor(data) {
//     super(data)
//     if (!data) {
//       this.data_.type = 'double'
//       this.human_type_ = 'Двусторонняя'
//       this.data_.side_a_reader = ''
//       this.data_.side_b_reader = ''
//       this.data_.side_a_terra = ''
//       this.data_.side_b_terra = ''
//       this.data_.side_a_apb = false
//       this.data_.side_b_apb = false
//       this.data_.lock = ''
//       this.data_.open_sensor = ''
//       this.data_.remote_button = ''
//     }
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
//     if (this.side_b_terra) { this.tags_.push(this.side_b_terra) }
//   }
//
//   /**
//    * Update access point zones tags
//    */
//   updateTags() {
//     this.tags_ = []
//     if (this.side_a_terra) { this.tags_.push(this.side_a_terra) }
//     if (this.side_b_terra) { this.tags_.push(this.side_b_terra) }
//   }
//
//   /** @type {string} */
//   get side_a_reader() { return this.data_.side_a_reader }
//
//   /** @type {string} */
//   get side_b_reader() { return this.data_.side_b_reader }
//
//   /** @type {string} */
//   get side_a_terra() { return this.data_.side_a_terra }
//
//   /** @type {string} */
//   get side_b_terra() { return this.data_.side_b_terra }
//
//   /** @type {boolean} */
//   get side_a_apb() { return this.data_.side_a_apb }
//
//   /** @type {boolean} */
//   get side_b_apb() { return this.data_.side_b_apb }
//
//   /** @type {string} */
//   get remote_button() { return this.data_.remote_button }
//
//   /** @type {string} */
//   get lock() { return this.data_.lock }
//
//   /** @type {string} */
//   get open_sensor() { return this.data_.open_sensor }
//
//   /** @type {string} */
//   get migration_path() { return `${this.side_a_terra} -> ${this.side_b_terra}` }
//
//   /** @type {string} */
//   get side_a_identification_method() { return this.data_.side_a_identification_method }
//
//   /** @type {string} */
//   get side_b_identification_method() { return this.data_.side_b_identification_method }
//
//   // Setters
//
//   /** @type {string} */
//   set side_a_reader(value) { this.data_.side_a_reader = value }
//
//   /** @type {string} */
//   set side_b_reader(value) { this.data_.side_b_reader = value }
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
//     if (!this.side_a_terra) { this.building_ = this.side_b_terra.split(':', 3)[2] || '' }
//     this.updateTags()
//   }
//
//   /** @type {boolean} */
//   set side_a_apb(value) { this.data_.side_a_apb = value }
//
//   /** @type {boolean} */
//   set side_b_apb(value) { this.data_.side_b_apb = value }
//
//   /** @type {string} */
//   set lock(value) { this.data_.lock = value }
//
//   /** @type {string} */
//   set open_sensor(value) { this.data_.open_sensor = value }
//
//   /** @type {string} */
//   set remote_button(value) { this.data_.remote_button = value }
//
//   /** @type {string} */
//   set side_a_identification_method(value) { this.data_.side_a_identification_method = value }
//
//   /** @type {string} */
//   set side_b_identification_method(value) { this.data_.side_b_identification_method = value }
// }
//
// export default DoubleAccessPointModel
