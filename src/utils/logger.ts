import pino from 'pino'

import type { LoggingConfig } from '@/types/config'

/**
 * Creates and configures a Pino logger instance based on application configuration
 */
export function createLogger(config: LoggingConfig) {
  const transport = pino.transport({
    targets: [
      // Console transport
      {
        target: 'pino-pretty',
        level: config.level,
        options: {
          colorize: true,
          translateTime: 'yyyy-mm-dd HH:MM:ss',
          ignore: 'pid,hostname',
        },
      },
      // File transport (if enabled)
      ...(config.file.enabled
        ? [
            {
              target: 'pino/file',
              level: config.level,
              options: {
                destination: config.file.path,
                mkdir: true,
              },
            },
          ]
        : []),
    ],
  })

  const logger = pino(
    {
      level: config.level,
      formatters: {
        level: (label: string) => ({ level: label }),
      },
      timestamp: pino.stdTimeFunctions.isoTime,
      // Only use pretty formatting in development or when explicitly configured
      ...(config.format === 'json' ? {} : {}),
    },
    transport
  )

  return logger
}

// Default logger instance (will be initialized with actual config in main app)
let logger: pino.Logger

export function initializeLogger(config: LoggingConfig) {
  logger = createLogger(config)
  return logger
}

export function getLogger(): pino.Logger {
  if (!logger) {
    throw new Error(
      'Logger not initialized. Call initializeLogger() before using getLogger()'
    )
  }
  return logger
}

// Export a default logger instance for convenience
export { logger }
