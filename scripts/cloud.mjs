import { build } from 'vite'
const vars = ['DATABASE_URL', 'REDIS_URL', 'RELAY_PASSWORD']
const configured = vars.filter((k) => process.env[k])
if (configured.length && configured.length !== vars.length)
  throw Error(
    'Incomplete Relay configuration. Supply DATABASE_URL, REDIS_URL and RELAY_PASSWORD together.',
  )
if (configured.length && process.env.RELAY_PASSWORD.length < 16)
  throw Error('Use a random RELAY_PASSWORD of 16 characters or longer.')
const mode = configured.length ? 'cloud' : 'demo'
console.log('Relay build mode:', mode)
await build({ define: { 'import.meta.env.VITE_RELAY_MODE': JSON.stringify(mode) } })
