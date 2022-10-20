const path = require('path')
const webpack = require('webpack')
const ESLintPlugin = require('eslint-webpack-plugin')

module.exports = {
  entry: [
    'babel-polyfill',
    './src/index.js'
  ],
  output: {
    filename: 'app.js',
    path: path.resolve(__dirname, '../skd-node/public')
  },
  module: {
    rules: [
      {
        test: /\.m?js/,
        exclude: /(node_modules)/,
        use: {
          loader: 'babel-loader',
          options: { presets: ['@babel/preset-env'] }
        }
      }, {
        test: /\.(scss)$/,
        use: [{
          loader: 'style-loader'
        }, {
          loader: 'css-loader'
        }, {
          loader: 'postcss-loader',
          options: {
            // eslint-disable-next-line global-require
            plugins: () => ([require('autoprefixer'), require('precss')])
          }
        }, {
          loader: 'sass-loader'
        }]
      }, {
        test: /\.(png|ttf|eot|svg|jpg)(\?\s\S]+)?$/,
        use: {
          loader: 'file-loader',
          options: { outputPath: 'assets/' }
        }
      }, {
        test: /\.woff2?(\?v=[0-9]\.[0-9]\.[0-9])?$/,
        use: {
          loader: 'url-loader?limit=10000',
          options: { outputPath: 'assets/' }
        }
      }
    ]
  },
  plugins: [
    new webpack.EnvironmentPlugin({ PC_VERSION: '' }),
    new ESLintPlugin()
  ]
}
