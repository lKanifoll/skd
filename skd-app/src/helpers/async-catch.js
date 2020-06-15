'use strict'
import m from 'mithril'

export default async function asyncCatch(method, status, ...params) {
  let res = {
    result: null,
    error: null
  }

  try {
    if (params.length > 0)
      res.result = await method(...params)
    else
      res.result = await method()
  }
  catch (err) {
    res.error = err

    if (err.status === 401) { m.route.set('/login') }

    if (status)
      status.error = `Ошибка: ${err.message}`
  }

  return res
}
