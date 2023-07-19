const express = require('express')
const intel = require('intel')
const router = express.Router()
const SKDModule = require("../../nosql/skd-module")

/*const fish = [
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
]*/

router.get('/', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES_LIST.GET')
  log.info('Getting SKD Modules')
  try {
    const modules = await SKDModule.readAll()
    res.status(200).json(modules)
  } catch (err) {
    log.error('Error getting SKD Modules:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})

router.post('/', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.POST')
  log.info('Creating new SKD Module')
  const { name, description, access_point_type, id, version, access_point, flow } = req.body.module
  const module = new SKDModule({ id, name, description, access_point_type, version, access_point, flow })

  try {
    await module.create()
    res.status(200).json({ success: true, message: 'Module created successfully' })
  } catch (err) {
    log.error('Error creating new SKD Module:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})

router.delete('/:module_id', async (req, res) => {
  const log = intel.getLogger('REST.API.SKD_MODULES.DELETE')
  log.info('Deleting SKD Module')
  const { module_id } = req.params
  try {
    const module = await SKDModule.findById(module_id)
    if (module === null) {
      log.error('Error deleting SKD Module:', 'Module not exists')
      return res.status(500).json({ success: false, message: 'Module not exists' })
    }
    await module.delete()
    res.status(200).json({ success: true, message: 'Module deleted successfully' })
  } catch (err) {
    log.error('Error deleting SKD Module:', err)
    res.status(500).json({ success: false, message: err.message })
  }
})


module.exports = router