import { createServer } from 'http'

import express from 'express'
import pinoHttp from 'pino-http'

import { loadConfig } from '@/utils/config-loader'
import { getLogger } from '@/utils/logger'
import { DeviceDiscoveryService, MQTTService } from '@/services'
import { AppError, formatErrorResponse } from '@/types/errors'

/**
 * Format uptime in seconds to human-readable string
 */
function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (secs > 0 || parts.length === 0) parts.push(`${secs}s`)

  return parts.join(' ')
}

const startServer = async () => {
  const config = await loadConfig()
  // Initialize logger with config
  const logger = getLogger()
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

  // Set up Express app
  const app = express()

  // Create HTTP server for WebSocket
  const httpServer = createServer(app)

  // Initialize MQTT service
  const mqttService = new MQTTService(config)

  const deviceDiscovery = new DeviceDiscoveryService(mqttService, config)
  await deviceDiscovery.initializeState()

  // Start continuous polling with debounce
  deviceDiscovery.startPolling()

  if (config.mqtt.discovery?.enabled) {
    try {
      await deviceDiscovery.publishDiscoveryConfigs()
    } catch (error) {
      logger.error({ error }, 'Failed to publish MQTT Discovery configurations')
    }
  }

  // HTTP Server Configuration
  app.use(express.json())

  // HTTP request logging middleware
  app.use(
    pinoHttp({
      logger,
      autoLogging: true,
      customLogLevel: (_req, res, err) => {
        if (res.statusCode >= 500 || err) return 'error'
        if (res.statusCode >= 400) return 'warn'
        return 'info'
      },
    })
  )

  // Health check endpoint
  const startTime = Date.now()
  app.get('/health', async (_req, res) => {
    try {
      // Check MQTT connection
      const mqttConnected = mqttService.isConnected()

      // Calculate uptime
      const uptimeMs = Date.now() - startTime
      const uptimeSeconds = Math.floor(uptimeMs / 1000)

      const allHealthy = mqttConnected

      res.status(allHealthy ? 200 : 503).json({
        status: allHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        uptime: {
          seconds: uptimeSeconds,
          human: formatUptime(uptimeSeconds),
        },
        services: {
          mqtt: {
            status: mqttConnected ? 'connected' : 'disconnected',
          },
        },
      })
    } catch (error) {
      logger.error({ error }, 'Health check failed')
      res.status(503).json({
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: 'Health check failed',
      })
    }
  })

  app.use(
    (
      err: Error | AppError,
      req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const errorResponse = formatErrorResponse(err, req.path)

      logger.error(
        {
          err,
          path: req.path,
          method: req.method,
          statusCode: errorResponse.error.statusCode,
          code: errorResponse.error.code,
        },
        'Request error'
      )

      res.status(errorResponse.error.statusCode).json(errorResponse)
    }
  )

  // Default route
  app.get('/', (req, res) => {
    res.send('Nintendo Switch Online Status HA Sensor API is running')
  })

  const port = config.server.port || 3000
  const host = config.server.host || 'localhost'

  httpServer.listen(port, host, () => {
    logger.info({ host, port }, 'HTTP server running')
  })

  // Graceful shutdown handlers
  const gracefulShutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully')

    // Stop polling
    deviceDiscovery.stopPolling()

    // Close HTTP server
    httpServer.close(() => {
      logger.info('HTTP server closed')

      logger.info('Shutdown complete')
      process.exit(0)
    })

    // Force shutdown after 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout')
      process.exit(1)
    }, 10000)
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))

  return httpServer
}

export default startServer
