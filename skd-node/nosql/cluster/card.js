const path = require('path')
const config = require('config')
const CardModel = require(path.join(__dirname, '../card'))

class ClusterCardModel extends CardModel {
  constructor(data) {
      super(data)
  }


}

module.exports = ClusterCardModel
