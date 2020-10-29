const path = require('path')
// const config = require('config')
const CardModel = require(path.join(__dirname, '../card'))
// const LuaLoader = require(path.join(__dirname, '../../util/lua-loader'))

class ClusterCardModel extends CardModel {
  constructor(data) {
    super(data)
  }

  async create() {
    await super.create()
    await this.createInCluster()
    return
  }

  createInCluster() {

  }
}

module.exports = ClusterCardModel
