export interface ServerConfig {
  port: number
  host: string
}

export interface PollingConfig {
  interval: number // milliseconds between pings
}

export interface SwitchConfig {
  ip: string
  polling: PollingConfig
}

export interface MQTTBrokerConfig {
  url: string
  username?: string
  password?: string
}

export interface MQTTOptionsConfig {
  keepalive: number
  reconnectPeriod: number
  connectTimeout: number
}

export interface MQTTPublishingConfig {
  topic: string
  qos: 0 | 1 | 2
  retain: boolean
}

export interface MQTTDiscoveryDeviceConfig {
  name: string
  manufacturer: string
  model: string
  identifiers: string[]
  sw_version?: string
}

export interface MQTTDiscoveryConfig {
  enabled: boolean
  prefix: string
  device: MQTTDiscoveryDeviceConfig
}

export interface MQTTConfig {
  broker: MQTTBrokerConfig
  options: MQTTOptionsConfig
  publishing: MQTTPublishingConfig
  discovery?: MQTTDiscoveryConfig
}

export interface LoggingFileConfig {
  enabled: boolean
  path: string
  maxSize: string
  maxFiles: number
}

export interface LoggingConfig {
  level: 'trace' | 'debug' | 'info' | 'warn' | 'error'
  format: 'json' | 'pretty'
  file: LoggingFileConfig
}

export interface AppConfig {
  server: ServerConfig
  switch: SwitchConfig
  mqtt: MQTTConfig
  logging: LoggingConfig
  timezone: string
}
