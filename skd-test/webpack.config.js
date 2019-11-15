const HtmlWebpackPlugin = require('html-webpack-plugin')
const path = require('path')

module.exports = [
  {
    mode: 'development',
    entry: ['./src/electron.ts'],
    target: 'electron-main',
    resolve: {
       extensions: [".ts"]
    },
    module: {
      rules: [{
        test: /\.ts$/,
        // include: [/src\/electron.ts/, /src\/electron/],
        use: [{ loader: 'ts-loader' }]
      }, {
        test: /\.js/,
        exclude: path.resolve(__dirname, 'node_modules/mqtt'),
      }]
    },
    output: {
      path: path.join(__dirname, 'build'),
      filename: 'electron.js'
    },
  }, {
    mode: 'development',
    entry: ['./src/app.tsx'],
    target: 'electron-renderer',
    devtool: 'source-map',
    resolve: {
       extensions: [".ts", ".tsx", ".js"]
    },
    module: {
      rules: [{
        test: /\.ts(x?)$/,
        include: /src/,
        use: [{ loader: 'ts-loader' }]
      }, {
        test: /\.css$/,
        use: [{ loader: 'style-loader' }, { loader: 'css-loader' }, { loader: 'resolve-url-loader' }]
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
      }]
    },
    output: {
      path: path.join(__dirname, 'build'),
      filename: 'react.js'
    },
    plugins: [
      new HtmlWebpackPlugin({
        template: './src/index.html'
      })
    ]
  }
]
