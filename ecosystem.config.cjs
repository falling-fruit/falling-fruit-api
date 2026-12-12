module.exports = {
  name: 'api',
  script: './build/index.js',
  interpreter: 'node',
  node_args: '--enable-source-maps --max-http-header-size=32768',
  instances: 4,
  exec_mode: 'cluster',
  merge_logs: true,
  env: {
    NODE_ENV: 'production'
  }
}
