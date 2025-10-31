// mqtt.ts Holds the MQTT client setup and connection logic
import mqtt, { MqttClient } from 'mqtt'

import { AppConfig } from '@/types'
import { getLogger } from '@/utils/logger'

export class MQTTService {
  private client: MqttClient
  private readonly config: AppConfig
  private connected: boolean = false
  private reconnecting: boolean = false
  private onReconnectCallback?: () => void
  private logger = getLogger()

  constructor(config: AppConfig) {
    this.config = config

    const connectionOptions: mqtt.IClientOptions = {
      keepalive: this.config.mqtt.options.keepalive,
      reconnectPeriod: this.config.mqtt.options.reconnectPeriod,
      connectTimeout: this.config.mqtt.options.connectTimeout,
    }

    const authOptions: Partial<mqtt.IClientOptions> = {}
    if (this.config.mqtt.broker.username && this.config.mqtt.broker.password) {
      authOptions.username = this.config.mqtt.broker.username
      authOptions.password = this.config.mqtt.broker.password
    }

    this.client = mqtt.connect(this.config.mqtt.broker.url, {
      ...connectionOptions,
      ...authOptions,
    })
    this.setupEventHandlers()
  }

  private setupEventHandlers() {
    this.client.on('connect', () => {
      this.logger.info('Connected to MQTT broker')
      this.connected = true
      this.reconnecting = false

      // Call reconnect callback if set (for republishing state)
      if (this.onReconnectCallback) {
        this.onReconnectCallback()
      }
    })

    this.client.on('reconnect', () => {
      this.logger.info('Reconnecting to MQTT broker...')
      this.reconnecting = true
    })

    this.client.on('error', error => {
      this.logger.error({ error }, 'MQTT connection error')
    })

    this.client.on('close', () => {
      this.logger.info('MQTT connection closed')
      this.connected = false
    })

    this.client.on('offline', () => {
      this.logger.warn('MQTT client went offline')
      this.connected = false
    })
  }

  public async publish(
    topic: string,
    message: string | Buffer,
    options?: mqtt.IClientPublishOptions
  ): Promise<void> {
    const finalTopic = topic || this.config.mqtt.publishing.topic
    const defaultOptions: Partial<mqtt.IClientPublishOptions> = {
      qos: this.config.mqtt.publishing.qos,
      retain: this.config.mqtt.publishing.retain,
    }
    const finalOptions = { ...defaultOptions, ...options }

    return new Promise((resolve, reject) => {
      this.client.publish(finalTopic, message, finalOptions, error => {
        if (error) {
          this.logger.error({ error, topic: finalTopic }, 'MQTT publish error')
          reject(error)
        } else {
          resolve()
        }
      })
    })
  }

  public isConnected(): boolean {
    return this.connected
  }

  public onReconnect(callback: () => void): void {
    this.onReconnectCallback = callback
  }

  public subscribe(topic: string, options?: mqtt.IClientSubscribeOptions) {
    this.client.subscribe(topic, options, (error, granted) => {
      if (error) {
        this.logger.error({ error, topic }, 'Subscribe error')
      } else {
        this.logger.info({ topic, granted }, 'Subscribed to topic')
      }
    })
  }

  public onMessage(callback: (topic: string, message: Buffer) => void) {
    this.client.on('message', (topic, message) => {
      callback(topic, message)
    })
  }

  /**
   * Publish Home Assistant MQTT Discovery configuration
   * This allows Home Assistant to automatically discover and configure sensors
   */
  public async publishDiscoveryConfig(
    component: string,
    objectId: string,
    config: Record<string, unknown>,
    nodeId: string = 'nintendo_switch'
  ): Promise<void> {
    const discoveryPrefix =
      this.config.mqtt.discovery?.prefix || 'homeassistant'
    const topic = `${discoveryPrefix}/${component}/${nodeId}/${objectId}/config`

    this.logger.debug(
      { topic, component, objectId },
      'Publishing discovery config'
    )

    await this.publish(topic, JSON.stringify(config), {
      retain: true,
      qos: 1,
    })
  }

  /**
   * Remove Home Assistant MQTT Discovery configuration
   */
  public async removeDiscoveryConfig(
    component: string,
    objectId: string,
    nodeId: string = 'nintendo_switch'
  ): Promise<void> {
    const discoveryPrefix =
      this.config.mqtt.discovery?.prefix || 'homeassistant'
    const topic = `${discoveryPrefix}/${component}/${nodeId}/${objectId}/config`

    this.logger.debug(
      { topic, component, objectId },
      'Removing discovery config'
    )

    await this.publish(topic, '', {
      retain: true,
      qos: 1,
    })
  }
}
