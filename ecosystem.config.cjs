module.exports = {
  name: 'api',
  script: './src/index.ts',
  interpreter: 'node',
  node_args: '--import tsx --max-http-header-size=32768',
  instances: 4,
  exec_mode: 'cluster',
  merge_logs: true,
  env: {
    NODE_ENV: 'production'
  }
}
