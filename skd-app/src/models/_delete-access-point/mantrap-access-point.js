// import TurnstileAccessPointModel from './turnstile-access-point'
//
// class MantrapAccessPoint extends TurnstileAccessPointModel {
//   constructor(data) {
//     super(data)
//     if (!data) {
//       this.data_.type = 'mantrap'
//       this.human_type_ = 'Шлюз'
//       this.data_.side_inner_reader = ''
//       this.data_.side_inner_open_sensor = ''
//       this.data_.side_inner_identification_method = this.data_.side_inner_identification_method || 'card'
//       this.data_.side_b_card_box_reader = ''
//       this.data_.side_b_card_box_lock = ''
//       this.data_.side_b_card_box_sensor = ''
//       this.data_.busy_indication_relay = ''
//       this.data_.card_box_type = 'taking'
//     }
//
//     this.data_.access_confirmed_relay = this.data_.access_confirmed_relay || ''
//     this.data_.busy_indication_relay = this.data_.busy_indication_relay || ''
//   }
//
//   /** @type {string} */
//   get side_inner_reader() { return this.data_.side_inner_reader }
//
//   /** @type {string} */
//   get access_confirmed_relay() { return this.data_.access_confirmed_relay }
//
//   /** @type {string} */
//   get busy_indication_relay() { return this.data_.busy_indication_relay }
//
//   /** @type {string} */
//   get side_inner_open_sensor() { return this.data_.side_inner_open_sensor }
//
//   /** @type {string} */
//   get side_b_card_box_reader() { return this.data_.side_b_card_box_reader }
//
//   /** @type {string} */
//   get side_b_card_box_lock() { return this.data_.side_b_card_box_lock }
//
//   /** @type {string} */
//   get side_b_card_box_sensor() { return this.data_.side_b_card_box_sensor }
//
//   /** @type {string} */
//   get card_box_type() { return this.data_.card_box_type }
//
//   /** @type {string} */
//   get side_inner_identification_method() { return this.data_.side_inner_identification_method }
//
//   /** @type {string} */
//   get inside_remote_button() { return this.data_.inside_remote_button }
//
//   // Setters
//
//   /** @type {string} */
//   set side_inner_reader(value) { this.data_.side_inner_reader = value }
//
//   /** @type {string} */
//   set access_confirmed_relay(value) { this.data_.access_confirmed_relay = value }
//
//   /** @type {string} */
//   set busy_indication_relay(value) { this.data_.busy_indication_relay = value }
//
//   /** @type {string} */
//   set side_inner_open_sensor(value) { this.data_.side_inner_open_sensor = value }
//
//   /** @type {string} */
//   set side_b_card_box_reader(value) { this.data_.side_b_card_box_reader = value }
//
//   /** @type {string} */
//   set side_b_card_box_lock(value) { this.data_.side_b_card_box_lock = value }
//
//   /** @type {string} */
//   set side_b_card_box_sensor(value) { this.data_.side_b_card_box_sensor = value }
//
//   /** @type {string} */
//   set inside_remote_button(value) { this.data_.inside_remote_button = value }
//
//   /** @type {string} */
//   set card_box_type(value) {
//     if (value !== 'taking' && value !== 'returning') {
//       this.data_.card_box_type = 'taking'
//     } else {
//       this.data_.card_box_type = value
//     }
//   }
//
//   /** @type {string} */
//   set side_inner_identification_method(value) { this.data_.side_inner_identification_method = value }
// }
//
// export default MantrapAccessPoint
