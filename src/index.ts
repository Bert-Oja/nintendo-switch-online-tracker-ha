// Main application entry point

import { loadConfig } from '@/utils/config-loader'
import { initializeLogger } from '@/utils/logger'

import startServer from './server'

const startApp = async () => {
  const config = await loadConfig()

  // Initialize logger with config
  const logger = initializeLogger(config.logging)
  logger.info('Starting application...')

  // Set timezone from config
  if (config.timezone) {
    process.env.TZ = config.timezone
    logger.info({ timezone: config.timezone }, 'Timezone set')
  } else {
    const systemTimezone =
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'
    logger.info({ timezone: systemTimezone }, 'Using system timezone')
  }

  await startServer()

  logger.info('Application started successfully')
}

startApp().catch(err => {
  // Logger may not be initialized yet, use console as fallback
  console.error('Failed to start application:', err)
  process.exit(1)
})
