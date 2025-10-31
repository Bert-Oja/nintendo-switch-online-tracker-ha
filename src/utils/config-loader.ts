import fs from 'fs/promises'
import path from 'path'

import yaml from 'js-yaml'

import { AppConfig } from '@/types'

// ==================== DEFAULT CONFIGURATION VALUES ====================

// Server defaults
const DEFAULT_SERVER_PORT = 3000
const DEFAULT_SERVER_HOST = '0.0.0.0'

// Switch defaults
const DEFAULT_SWITCH_IP = '192.168.1.100'
const DEFAULT_SWITCH_POLLING_INTERVAL = 5000

// MQTT defaults
const DEFAULT_MQTT_BROKER_URL = 'mqtt://localhost:1883'
const DEFAULT_MQTT_KEEPALIVE = 60
const DEFAULT_MQTT_RECONNECT_PERIOD = 1000
const DEFAULT_MQTT_CONNECT_TIMEOUT = 30000
const DEFAULT_MQTT_PUBLISHING_TOPIC = 'nintendo/switch/online_status'
const DEFAULT_MQTT_PUBLISHING_QOS = 1
const DEFAULT_MQTT_PUBLISHING_RETAIN = true

// Logging defaults
const DEFAULT_LOGGING_LEVEL = 'info'
const DEFAULT_LOGGING_FORMAT = 'json'
const DEFAULT_LOGGING_FILE_ENABLED = false
const DEFAULT_LOGGING_FILE_PATH = './logs/app.log'
const DEFAULT_LOGGING_FILE_MAX_SIZE = '10m'
const DEFAULT_LOGGING_FILE_MAX_FILES = 5

// Timezone default
const DEFAULT_TIMEZONE = 'UTC'

// ==================== HELPER FUNCTIONS ====================

const getEnvValue = (key: string): string | undefined => {
  return process.env[`APP_${key}`]
}

const applyEnvOverrides = (config: AppConfig): AppConfig => {
  // Server Config Overrides
  if (getEnvValue('SERVER_PORT')) {
    config.server.port = parseInt(getEnvValue('SERVER_PORT')!, 10)
  }
  if (getEnvValue('SERVER_HOST')) {
    config.server.host = getEnvValue('SERVER_HOST')!
  }

  // Switch Config Overrides
  if (getEnvValue('SWITCH_IP')) {
    config.switch.ip = getEnvValue('SWITCH_IP')!
  }
  if (getEnvValue('SWITCH_POLLING_INTERVAL')) {
    config.switch.polling.interval = parseInt(
      getEnvValue('SWITCH_POLLING_INTERVAL')!,
      10
    )
  }

  // MQTT Config Overrides
  if (getEnvValue('MQTT_BROKER_URL')) {
    config.mqtt.broker.url = getEnvValue('MQTT_BROKER_URL')!
  }
  if (getEnvValue('MQTT_BROKER_USERNAME')) {
    config.mqtt.broker.username = getEnvValue('MQTT_BROKER_USERNAME')!
  }
  if (getEnvValue('MQTT_BROKER_PASSWORD')) {
    config.mqtt.broker.password = getEnvValue('MQTT_BROKER_PASSWORD')!
  }
  if (getEnvValue('MQTT_OPTIONS_KEEPALIVE')) {
    config.mqtt.options.keepalive = parseInt(
      getEnvValue('MQTT_OPTIONS_KEEPALIVE')!,
      10
    )
  }
  if (getEnvValue('MQTT_OPTIONS_RECONNECT_PERIOD')) {
    config.mqtt.options.reconnectPeriod = parseInt(
      getEnvValue('MQTT_OPTIONS_RECONNECT_PERIOD')!,
      10
    )
  }
  if (getEnvValue('MQTT_OPTIONS_CONNECT_TIMEOUT')) {
    config.mqtt.options.connectTimeout = parseInt(
      getEnvValue('MQTT_OPTIONS_CONNECT_TIMEOUT')!,
      10
    )
  }
  if (getEnvValue('MQTT_PUBLISHING_TOPIC')) {
    config.mqtt.publishing.topic = getEnvValue('MQTT_PUBLISHING_TOPIC')!
  }
  if (getEnvValue('MQTT_PUBLISHING_QOS')) {
    config.mqtt.publishing.qos = parseInt(
      getEnvValue('MQTT_PUBLISHING_QOS')!,
      10
    ) as 0 | 1 | 2
  }
  if (getEnvValue('MQTT_PUBLISHING_RETAIN')) {
    config.mqtt.publishing.retain =
      getEnvValue('MQTT_PUBLISHING_RETAIN') === 'true'
  }

  // Logging Config Overrides
  if (getEnvValue('LOGGING_LEVEL')) {
    config.logging.level = getEnvValue('LOGGING_LEVEL')! as
      | 'trace'
      | 'debug'
      | 'info'
      | 'warn'
      | 'error'
  }
  if (getEnvValue('LOGGING_FORMAT')) {
    config.logging.format = getEnvValue('LOGGING_FORMAT')! as 'json' | 'pretty'
  }
  if (getEnvValue('LOGGING_FILE_ENABLED')) {
    config.logging.file.enabled = getEnvValue('LOGGING_FILE_ENABLED') === 'true'
  }
  if (getEnvValue('LOGGING_FILE_PATH')) {
    config.logging.file.path = getEnvValue('LOGGING_FILE_PATH')!
  }
  if (getEnvValue('LOGGING_FILE_MAX_SIZE')) {
    config.logging.file.maxSize = getEnvValue('LOGGING_FILE_MAX_SIZE')!
  }
  if (getEnvValue('LOGGING_FILE_MAX_FILES')) {
    config.logging.file.maxFiles = parseInt(
      getEnvValue('LOGGING_FILE_MAX_FILES')!,
      10
    )
  }

  // Timezone Override
  if (getEnvValue('TIMEZONE')) {
    config.timezone = getEnvValue('TIMEZONE')!
  }

  return config
}

const applyDefaults = (config: Partial<AppConfig>): AppConfig => {
  return {
    server: {
      port: config.server?.port ?? DEFAULT_SERVER_PORT,
      host: config.server?.host ?? DEFAULT_SERVER_HOST,
    },
    switch: {
      ip: config.switch?.ip ?? DEFAULT_SWITCH_IP,
      polling: {
        interval:
          config.switch?.polling?.interval ?? DEFAULT_SWITCH_POLLING_INTERVAL,
      },
    },
    mqtt: {
      broker: {
        url: config.mqtt?.broker?.url ?? DEFAULT_MQTT_BROKER_URL,
        username: config.mqtt?.broker?.username,
        password: config.mqtt?.broker?.password,
      },
      options: {
        keepalive: config.mqtt?.options?.keepalive ?? DEFAULT_MQTT_KEEPALIVE,
        reconnectPeriod:
          config.mqtt?.options?.reconnectPeriod ??
          DEFAULT_MQTT_RECONNECT_PERIOD,
        connectTimeout:
          config.mqtt?.options?.connectTimeout ?? DEFAULT_MQTT_CONNECT_TIMEOUT,
      },
      publishing: {
        topic: config.mqtt?.publishing?.topic ?? DEFAULT_MQTT_PUBLISHING_TOPIC,
        qos: (config.mqtt?.publishing?.qos ?? DEFAULT_MQTT_PUBLISHING_QOS) as
          | 0
          | 1
          | 2,
        retain:
          config.mqtt?.publishing?.retain ?? DEFAULT_MQTT_PUBLISHING_RETAIN,
      },
      discovery: config.mqtt?.discovery,
    },
    logging: {
      level: config.logging?.level ?? DEFAULT_LOGGING_LEVEL,
      format: config.logging?.format ?? DEFAULT_LOGGING_FORMAT,
      file: {
        enabled: config.logging?.file?.enabled ?? DEFAULT_LOGGING_FILE_ENABLED,
        path: config.logging?.file?.path ?? DEFAULT_LOGGING_FILE_PATH,
        maxSize: config.logging?.file?.maxSize ?? DEFAULT_LOGGING_FILE_MAX_SIZE,
        maxFiles:
          config.logging?.file?.maxFiles ?? DEFAULT_LOGGING_FILE_MAX_FILES,
      },
    },
    timezone: config.timezone ?? DEFAULT_TIMEZONE,
  }
}

const isValidUrl = (url: string): boolean => {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

const validateConfig = (config: AppConfig): void => {
  const errors: string[] = []

  // Server validation
  if (config.server.port < 1 || config.server.port > 65535) {
    errors.push('server.port must be between 1 and 65535')
  }

  // Switch validation
  if (!config.switch.ip || config.switch.ip.trim() === '') {
    errors.push('switch.ip is required')
  }
  if (config.switch.polling.interval <= 0) {
    errors.push('switch.polling.interval must be greater than 0')
  }

  // MQTT validation
  if (!config.mqtt.broker.url || config.mqtt.broker.url.trim() === '') {
    errors.push('mqtt.broker.url is required')
  }
  if (config.mqtt.broker.url && !isValidUrl(config.mqtt.broker.url)) {
    errors.push('mqtt.broker.url must be a valid URL')
  }
  if (![0, 1, 2].includes(config.mqtt.publishing.qos)) {
    errors.push('mqtt.publishing.qos must be 0, 1, or 2')
  }
  if (
    !config.mqtt.publishing.topic ||
    config.mqtt.publishing.topic.trim() === ''
  ) {
    errors.push('mqtt.publishing.topic is required')
  }

  // Logging validation
  if (
    !['trace', 'debug', 'info', 'warn', 'error'].includes(config.logging.level)
  ) {
    errors.push('logging.level must be one of: trace, debug, info, warn, error')
  }
  if (!['json', 'pretty'].includes(config.logging.format)) {
    errors.push('logging.format must be either "json" or "pretty"')
  }

  if (errors.length > 0) {
    throw new Error(
      `Configuration validation errors:\n- ${errors.join('\n- ')}`
    )
  }
}

const substituteEnvVars = (value: string): string => {
  // Replace ${VAR_NAME} with environment variable value
  return value.replace(/\$\{([^}]+)\}/g, (_, varName) => {
    const envValue = process.env[varName]
    if (envValue === undefined) {
      throw new Error(
        `Environment variable ${varName} is not set but referenced in config`
      )
    }
    return envValue
  })
}

const processConfigValues = (obj: unknown): unknown => {
  if (typeof obj === 'string') {
    return substituteEnvVars(obj)
  }
  if (Array.isArray(obj)) {
    return obj.map(processConfigValues)
  }
  if (obj !== null && typeof obj === 'object') {
    const result: Record<string, unknown> = {}
    for (const key in obj) {
      result[key] = processConfigValues((obj as Record<string, unknown>)[key])
    }
    return result
  }
  return obj
}

// ==================== MAIN EXPORT ====================

export async function loadConfig(configPath?: string): Promise<AppConfig> {
  const configFilePath =
    configPath || path.join(process.cwd(), 'config', 'config.yml')

  try {
    const fileContent = await fs.readFile(configFilePath, 'utf-8')
    let rawConfig = yaml.load(fileContent) as Partial<AppConfig>

    // Substitute environment variables in YAML (${VAR_NAME})
    rawConfig = processConfigValues(rawConfig) as Partial<AppConfig>

    // Apply defaults for missing values
    let config = applyDefaults(rawConfig)

    // Apply environment variable overrides (APP_* prefix)
    config = applyEnvOverrides(config)

    // Validate configuration
    validateConfig(config)

    return config
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(
        `Configuration file not found: ${configFilePath}\n` +
          `Please copy config.yml.example to config.yml and configure it.`
      )
    }
    throw error
  }
}
