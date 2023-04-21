// import AbstractAccessPoint from './abstract-access-point'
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
// class TurnstileAccessPoint extends AbstractAccessPoint {
//   constructor(data) {
//     super(data)
//     if (!data) {
//       this.data_.type = 'turnstile'
//       this.human_type_ = 'Турникет'
//       this.data_.side_a_reader = ''
//       this.data_.side_b_reader = ''
//       this.data_.side_a_terra = ''
//       this.data_.side_b_terra = ''
//       this.data_.side_a_apb = false
//       this.data_.side_b_apb = false
//       this.data_.side_a_lock = ''
//       this.data_.side_b_lock = ''
//       this.data_.side_a_open_sensor = ''
//       this.data_.side_b_open_sensor = ''
//       this.data_.side_a_remote_button = ''
//       this.data_.side_b_remote_button = ''
//       // this.data_.inside_remote_button = ''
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
//   get side_a_lock() { return this.data_.side_a_lock }
//
//   /** @type {string} */
//   get side_b_lock() { return this.data_.side_b_lock }
//
//   /** @type {string} */
//   get side_a_open_sensor() { return this.data_.side_a_open_sensor }
//
//   /** @type {string} */
//   get side_b_open_sensor() { return this.data_.side_b_open_sensor }
//
//   /** @type {string} */
//   get side_a_remote_button() { return this.data_.side_a_remote_button }
//
//   /** @type {string} */
//   get side_b_remote_button() { return this.data_.side_b_remote_button }
//
//   /** @type {string} */
//   get inside_remote_button() { return this.data_.inside_remote_button }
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
//   set side_a_lock(value) { this.data_.side_a_lock = value }
//
//   /** @type {string} */
//   set side_b_lock(value) { this.data_.side_b_lock = value }
//
//   /** @type {string} */
//   set side_a_open_sensor(value) { this.data_.side_a_open_sensor = value }
//
//   /** @type {string} */
//   set side_b_open_sensor(value) { this.data_.side_b_open_sensor = value }
//
//   /** @type {string} */
//   set side_a_remote_button(value) { this.data_.side_a_remote_button = value }
//
//   /** @type {string} */
//   set side_b_remote_button(value) { this.data_.side_b_remote_button = value }
//
//   /** @type {string} */
//   set inside_remote_button(value) { this.data_.inside_remote_button = value }
//
//   /** @type {string} */
//   set side_a_identification_method(value) { this.data_.side_a_identification_method = value }
//
//   /** @type {string} */
//   set side_b_identification_method(value) { this.data_.side_b_identification_method = value }
// }
//
// export default TurnstileAccessPoint
