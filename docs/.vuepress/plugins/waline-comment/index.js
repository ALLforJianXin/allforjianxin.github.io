const path = require('path')

module.exports = (opts = {}) => {
  return {
    name: 'local-waline-comment',
    define: {
      WALINE_OPTIONS: opts.options || {},
      WALINE_CONTAINER: opts.container || 'main.page',
    },
    enhanceAppFiles: path.resolve(__dirname, 'enhanceAppFile.js'),
    globalUIComponents: 'WalineComment',
  }
}
