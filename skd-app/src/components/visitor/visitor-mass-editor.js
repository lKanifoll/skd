import VisitorModel from '../../models/visitor'
import VisitorPropertyModel from '../../models/visitor-property'
import MassEditor from '../mass-editor'

export default class VisitorMassEditor extends MassEditor {
  constructor() {
    super(VisitorModel, VisitorPropertyModel)
  }
}
