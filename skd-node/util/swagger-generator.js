const yaml = require('js-yaml')
const path = require('path')
const intel = require('intel')
const fs = require('fs')
const StaffPropertiesModel = require(path.join(__dirname, '../nosql/staff-property'))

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

function propToDsc(prop) {
  const ret = {}
  ret[prop.name] = {}
  Object.keys(prop).forEach(key => {
    if (key !== prop.name) {
      ret[prop.name][key] = prop[key]
    }
  })

  return ret
}

class SwaggerGenerator {
  static get STAFF_INTERNAL() { return staffInternal }

  static async generateStaff() {
    const props = await StaffPropertiesModel.readAll()
    const staff = {
      type: 'object',
      required: props.filter(prop => prop.required).map(prop => {
        if (prop.required) { return prop.name }
      }).concat(this.STAFF_INTERNAL.map(prop => prop.name)),
      properties: props.map(prop => {
        const ret = propToDsc(prop.json())
        switch (prop.type) {
          case 'directory_entry': ret[prop.name].type = 'string'; break
          case 'string': ret[prop.name].type = 'string'; ret[prop.name].minLength = 1; break
        }
        return ret
      }).concat(this.STAFF_INTERNAL.map(prop => propToDsc(prop)))
    }

    try {
      const dmp = yaml.dump({ staff: staff, search_parameters: staffSearch })
      fs.writeFileSync(path.join(__dirname, '../swagger/definitions/staff.yaml'), dmp)
      log.info(`Successfully generated staff swagger definition`)
    } catch (err) {
      log.error(`Error dumping props to yaml: ${err.message}`)
    }
  }
}

module.exports = SwaggerGenerator
