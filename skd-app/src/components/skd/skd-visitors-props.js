import SkdUserProps from './skd-user-props'
import VisitorPropertyModel from '../../models/visitor-property'

export default class SkdVisitorProps extends SkdUserProps {
  constructor() {
    super(VisitorPropertyModel)
  }
}
