// import TurnstileAccessPointModel from './turnstile-access-point'
//
// export default class TurnstileWithCardBoxAccessPointModel extends TurnstileAccessPointModel {
//   constructor(data) {
//     super(data)
//     if (!data) {
//       this.data_.type = 'turnstile_with_card_box'
//       this.human_type_ = 'Турникет с картоприёмником'
//       this.data_.side_b_card_box_reader = ''
//       this.data_.side_b_card_box_lock = ''
//       this.data_.side_b_card_box_sensor = ''
//       this.data_.card_box_type = 'taking'
//     }
//   }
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
//   // Setters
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
//   set card_box_type(value) {
//     if (value !== 'taking' && value !== 'returning') {
//       this.data_.card_box_type = 'taking'
//     } else {
//       this.data_.card_box_type = value
//     }
//   }
// }
