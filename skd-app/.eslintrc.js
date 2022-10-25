module.exports = {
  env: {
    commonjs: true, // need for require(...)
    browser: true,
    es2020: true
  },
  extends: [
    'eslint:recommended',
    'airbnb-base'
  ],
  globals: {
    Atomics: 'readonly',
    SharedArrayBuffer: 'readonly'
  },
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: 'module'
  },
  rules: {
    'linebreak-style': 0,
    'no-underscore-dangle': 'off',
    semi: ['error', 'never'],
    'arrow-parens': 'off',
    'max-len': 'off',
    'comma-dangle': 'off',
    'class-methods-use-this': 'off',
    'no-plusplus': 'off',
    camelcase: 'off',
    'no-param-reassign': 'off',
    'prefer-destructuring': 'off',
    'no-await-in-loop': 'off',
    'no-restricted-syntax': 'off',
    'no-continue': 'off',
    'one-var': 'off',
    'one-var-declaration-per-line': 'off',
    'guard-for-in': 'off'
  }
}
