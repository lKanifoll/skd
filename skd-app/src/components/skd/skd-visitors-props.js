import SkdUserProps from './skd-user-pops'
import VisitorPropertyModel from '../../models/visitor-property'

export default class SkdVisitorProps extends SkdUserProps {
  constructor() {
    super(VisitorPropertyModel)
  }
}
