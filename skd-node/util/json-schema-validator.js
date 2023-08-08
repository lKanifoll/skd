class JsonSchemaValidator {
  static validateData(data, schema) {
    for (const key in schema.properties) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const prop = schema.properties[key];
        const dataType = typeof data[key];

        if (prop.type !== dataType) {
          return `Неправильный тип для ${key}: ожидался ${prop.type}, получен ${dataType}`;
        }

        if (prop.enum && !prop.enum.includes(data[key])) {
          return `Недопустимое значение для ${key}: ${data[key]}. Ожидалось одно из: ${prop.enum.join(', ')}`;
        }

        if (prop.type === 'object' && prop.properties) {
          return this.validateData(data[key], { properties: prop.properties });
        }

        if (prop.type === 'array' && prop.items && prop.items.length > 0) {
          for (const item of data[key]) {
            for (const schemaItem of prop.items) {
              const result = this.validateData(item, { properties: schemaItem });
              if (typeof result === 'string') {
                return result;
              }
            }
          }
        }

        if (prop.type === 'array' && prop.items && !Array.isArray(prop.items)) {
          const result = this.validateData(data[key], { properties: prop.items });
          if (typeof result === 'string') {
            return result;
          }
        }
      } else if (schema.required.includes(key)) {
        return `Отсутствует обязательное свойство: ${key}`;
      }
    }

    if (Object.prototype.hasOwnProperty.call(data, 'additional_params') && Object.prototype.hasOwnProperty.call(schema, 'additional_params_list')) {
      const additionalParams = data['additional_params'];
      const additionalParamsList = schema['additional_params_list'];

      for (const param of additionalParamsList) {
        if (Object.prototype.hasOwnProperty.call(additionalParams, param.key)) {
          const dataType = typeof additionalParams[param.key];
          if (param.type !== dataType) {
            return `Неправильный тип для дополнительного параметра ${param.key}: ожидался ${param.type}, получен ${dataType}`;
          }
        }
      }
    }

    return true;
  }

  static filterData(data, schema) {
    const result = {};

    for (const key in schema.properties) {
      if (Object.prototype.hasOwnProperty.call(data, key)) {
        const prop = schema.properties[key];

        if (prop.type === 'object' && prop.properties) {
          result[key] = this.filterData(data[key], { properties: prop.properties });
        } else if (prop.type === 'array' && prop.items && prop.items.length > 0) {
          result[key] = [];
          for (const item of data[key]) {
            for (const schemaItem of prop.items) {
              result[key].push(this.filterData(item, { properties: schemaItem }));
            }
          }
        } else {
          result[key] = data[key];
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(data, 'additional_params') && Object.prototype.hasOwnProperty.call(schema, 'additional_params_list')) {
      const additionalParams = data['additional_params'];
      const additionalParamsList = schema['additional_params_list'];

      result['additional_params'] = {};

      for (const param of additionalParamsList) {
        if (Object.prototype.hasOwnProperty.call(additionalParams, param.key)) {
          result['additional_params'][param.key] = additionalParams[param.key];
        }
      }
    }

    return result;
  }

  static validateAndFilterData(data, schema) {
    const filteredData = this.filterData(data, schema);
    return this.validateData(filteredData, schema);
  }
}

module.exports = JsonSchemaValidator
