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
// class SingleAccessPointModel extends AbstractAccessPointModel {
//   constructor(data) {
//     super(data)
//     if (!data) {
//       this.data_.type = 'single'
//       this.human_type_ = 'Односторонняя'
//       this.data_.reader = ''
//       this.data_.button = ''
//       this.data_.lock = ''
//       this.data_.open_sensor = ''
//       this.data_.terra = ''
//       this.data_.remote_button = ''
//     }
//     this.data_.identification_method = this.data_.identification_method || 'card'
//
//     this.tags_ = this.terra ? [this.terra] : []
//
//     this.floor_ = parseFloor(this.terra)
//     this.building_ = this.terra.split(':', 3)[2] || ''
//   }
//
//   /** @type {string} */
//   get terra() { return this.data_.terra }
//
//   /** @type {string} */
//   get reader() { return this.data_.reader }
//
//   /** @type {string} */
//   get button() { return this.data_.button }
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
//   get migration_path() { return `${this.terra} -> ${this.terra}` }
//
//   /** @type {string} */
//   get identification_method() { return this.data_.identification_method }
//
//   /** @type {string} */
//   set terra(value) {
//     this.data_.terra = value
//     this.floor_ = parseFloor(this.terra)
//     this.building_ = this.terra.split(':', 3)[2]
//     this.tags_ = this.terra ? [this.terra] : []
//   }
//
//   // Setters
//
//   /** @type {string} */
//   set reader(value) { this.data_.reader = value }
//
//   /** @type {string} */
//   set button(value) { this.data_.button = value }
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
//   set identification_method(value) { this.data_.identification_method = value }
// }
//
// export default SingleAccessPointModel
