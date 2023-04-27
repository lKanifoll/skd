const express = require('express')
const intel = require('intel')
const router = express.Router()

const fish = [
  {
    name: '3 кнопки',
    access_point_type: 'Шлюз',
    version: '1.0',
    additional_parameters: [],
    access_points_in_use: [
      {
        access_point_name: 'Новая точка прохода: da520b40-e4ef-11ed-8a4f-e972633fd2fe',
        access_point_uuid: 'da520b40-e4ef-11ed-8a4f-e972633fd2fe'
      },
    ],
    module_description: 'Трёхкнопочный алгоритм шлюза'
  },
  {
    name: 'Устаревший',
    access_point_type: 'Шлюз',
    version: '1.0',
    additional_parameters: [],
    access_points_in_use: [
      {
        access_point_name: 'Новая точка прохода: fb0b6fd1-e4f3-11ed-b990-5d187e4239d2',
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

router.post('/', (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.POST')
  log.info('Write new SKD Modules')
  res.status(200).json({ success: true, message: 'OK' })
})

module.exports = router