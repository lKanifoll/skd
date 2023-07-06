const express = require('express')
const intel = require('intel')
const router = express.Router()
const FlowManager = require('../../util/node-red-flow-manager')

const fish = [
  {
    uuid: 'ddd814b4-e5a1-11ed-b5ea-0242ac120002',
    name: '3 кнопки',
    access_point_type: 'Шлюз',
    version: '1.0',
    additional_parameters: [],
    access_points_in_use: [
      {
        access_point_name: 'Шлюз главный вход',
        access_point_uuid: 'da520b40-e4ef-11ed-8a4f-e972633fd2fe'
      },
    ],
    module_description: 'Трёхкнопочный алгоритм шлюза'
  },
  {
    uuid: 'ee0ae758-e5a1-11ed-b5ea-0242ac120002',
    name: 'Устаревший',
    access_point_type: 'Шлюз',
    version: '1.0',
    additional_parameters: [
      {
        additional_parameter_name: 'Параметр, который мы придумали для нашего алгоритма',
        additional_parameter_type: 'string',
        additional_parameter_value: 'STRAZH FOREVER'
      },
      {
        additional_parameter_name: 'Еще один супер важный параметр без которого никак',
        additional_parameter_type: 'integer',
        additional_parameter_value: '255'
      },
      {
        additional_parameter_name: 'Действие с нарушителем правопорядка',
        additional_parameter_type: 'ENUM',
        additional_parameter_value: '[ "разряд тока", "струя газа", "электрический кулак по морде" ]'
      }
    ],
    access_points_in_use: [
      {
        access_point_name: 'Шлюз административное здание',
        access_point_uuid: 'fb0b6fd1-e4f3-11ed-b990-5d187e4239d2'
      },
    ],
    module_description: 'Устаревший алгоритм шлюза'
  }
]

router.get('/', (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES_LIST.GET')
  log.info('Getting SKD Modules')
  res.status(200).json(fish)
})

router.post('/', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.POST')
  log.info('Write new SKD Modules')
  const { name, access_point_type, id, version, access_point, flow } = req.body.module
  const customAlgorithm = new FlowManager(name, access_point_type, id, flow)
  await customAlgorithm.createAndLinkFlow()
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router