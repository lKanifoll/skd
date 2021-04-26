process.env.NODE_APP_INSTANCE = 'skd-access-test'
process.env.NODE_TLS_REJECT_UNAUTHORIZED = 0

const path = require('path')

const tests = {}
const tst = [
  'by-card', 'by-pin'
]
tst.forEach(item => tests[item] = () => require(path.join(__dirname, './tests/' + item)))

describe('all', () => {
  if (process.env.EXEC_TEST) {
    console.log(`Executing ${process.env.EXEC_TEST} test`)
    tests[process.env.EXEC_TEST]()
  } else {
    console.log(`Executing all tests`)
    for (const test in tests) {
      tests[test]()
    }
  }
})