import m from 'mithril'
import BasicComponent from './common/basic-component'
import BiometryModel from '../models/biometry'

class Biometry extends BasicComponent {
  constructor() {
    super()
    this.componentName_ = 'biometry'
    this.componentPath_ = '/skd/biometry'

    this.card = new BiometryModel()
    this.controls = [
      {}
    ]
  }

  componentView() {
    return m('', 'hi!')
  }
}

export default Biometry
