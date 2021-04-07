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
      "ecmaVersion": 2019
    },
    "rules": {
      "no-unused-vars": ["error", { "argsIgnorePattern": "next" }],
      "prefer-const": "error",
      "no-var": "error",
      "promise/no-promise-in-callback": "off",
      "promise/always-return": "off",
      "no-process-exit": "off"
    }
  }