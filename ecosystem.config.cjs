module.exports = {
  name: 'api',
  script: './build/index.js',
  interpreter: 'node',
  node_args: '--max-http-header-size=32768 --enable-source-maps',
  instances: 4,
  exec_mode: 'cluster',
  merge_logs: true
}
