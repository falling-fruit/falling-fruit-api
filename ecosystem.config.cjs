module.exports = {
  name: 'api',
  script: './src/index.ts',
  interpreter: 'node',
  node_args: '--max-http-header-size=32768 --import tsx',
  instances: 4,
  exec_mode: 'cluster',
  merge_logs: true
}
