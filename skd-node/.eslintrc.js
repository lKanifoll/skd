module.exports = {
  "env": {
    "commonjs": true,
    "es6": true,
    "node": true,
    "mocha": true
  },
  "extends": [
    "eslint:recommended",
    "plugin:node/recommended",
    "plugin:promise/recommended"
  ],
  "globals": {
    "Atomics": "readonly",
    "SharedArrayBuffer": "readonly"
  },
  "parserOptions": {
    "ecmaVersion": 2022
  },
  "rules": {
    'linebreak-style': 0,
    "no-unused-vars": ["error", { "argsIgnorePattern": "_" }],
    "prefer-const": "error",
    "no-var": "error",
    "promise/no-promise-in-callback": "off",
    "promise/always-return": "off",
    "no-process-exit": "off"
  }
}
