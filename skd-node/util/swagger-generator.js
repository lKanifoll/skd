const yaml = require('js-yaml')
const path = require('path')
const intel = require('intel')
const fs = require('fs')
const StaffPropertiesModel = require(path.join(__dirname, '../nosql/staff-property'))

let basePath = path.join(__dirname, '../swagger')
const log = intel.getLogger('REST.SWAGGER-GENERATOR')

const staffInternal = [
  {
    name: 'uuid',
    type: 'string',
    required: true,
    minLength: 36,
    maxLength: 36
  }, {
    name: 'access_point',
    type: 'string',
    required: true
  }, {
    name: 'cards',
    type: 'array',
    items: { type: 'integer' },
    required: true,
  }
]

const staffSearch = [
  {
    in: 'query',
    name: 'name',
    type: 'string',
    description: 'Employee name search parameter',
    required: false
  }, {
    in: 'query',
    name: 'second_name',
    type: 'string',
    description: 'Employee second name search parameter',
    required: false
  }, {
    in: 'query',
    name: 'surname',
    type: 'string',
    description: 'Employee surname search parameter',
    required: false
  }
]

function propsToDsc(props, obj) {
  props.forEach(prop => {
    obj[prop.name] = {}
    Object.keys(prop).forEach(key => {
      if (key !== 'name') {
        obj[prop.name][key] = prop[key]
      }
    })
  })
}

class SwaggerGenerator {
  static get STAFF_INTERNAL() { return staffInternal }

  static set basePath(path) { basePath = path }

  static async generateStaff() {
    const props = await StaffPropertiesModel.readAll()

    props.forEach(prop => {
      switch (prop.type) {
        case 'directory_entry': prop.type = 'string'; break
        case 'string': prop.type = 'string'; prop.minLength = 1; break
      }
    })

    const properties = {}
    propsToDsc(props.map(prop => prop.json()), properties)
    propsToDsc(this.STAFF_INTERNAL, properties)

    const staff = {
      type: 'object',
      required: props.filter(prop => prop.required).map(prop => {
        if (prop.required) { return prop.name }
      }).concat(this.STAFF_INTERNAL.map(prop => prop.name)),
      properties: properties
    }

    try {
      const dmp = yaml.dump({ staff: staff, search_parameters: staffSearch })
      fs.writeFileSync(path.join(basePath, 'definitions/staff.yaml'), dmp)
      log.info(`Successfully generated staff swagger definition`)
    } catch (err) {
      log.error(`Error dumping props to yaml: ${err.message}`)
    }
  }
}

module.exports = SwaggerGenerator
