// deviceDiscovery.ts - Service to discover Nintendo Switch devices on the local network
// Current support is for one device, configured via static IP in config file
// This service exposes the sensors to Home Assistant via MQTT Discovery
import ping from 'ping'

import { AppConfig } from '@/types'
import { getLogger } from '@/utils/logger'

import { MQTTService } from './mqtt'

export class DeviceDiscoveryService {
  private logger = getLogger()

  constructor(
    private mqtt: MQTTService,
    private config: AppConfig
  ) {
    // Setup MQTT reconnect handler to republish state
    this.mqtt.onReconnect(async () => {
      this.logger.info('MQTT reconnected, republishing current state...')
      try {
        await this.publishStatus()
      } catch (error) {
        this.logger.error(
          { error },
          'Failed to republish state after reconnect'
        )
      }
    })
  }

  private async isDeviceOnline(): Promise<boolean> {
    // Ping the Nintendo Switch at the configured IP address

    const pingResult = await ping.promise.probe(this.config.switch.ip, {
      timeout: 2,
    })
    return pingResult.alive || false
  }

  /**
   * Publish current status to MQTT and broadcast to WebSocket clients
   */
  private async publishStatus(): Promise<void> {
    const currentState = await this.isDeviceOnline()

    if (!currentState) {
      throw new Error('Cannot publish status: state not initialized')
    }

    const payload = {
      status: currentState ? 'online' : 'offline',
    }

    // Publish to MQTT
    await this.mqtt.publish(
      this.config.mqtt.publishing.topic,
      JSON.stringify(payload),
      {
        qos: this.config.mqtt.publishing.qos,
        retain: this.config.mqtt.publishing.retain,
      }
    )
  }

  /**
   * Initialize state on first run
   */
  async initializeState() {
    await this.publishStatus()
  }

  public async publishDiscoveryConfigs() {
    // Check if discovery is enabled
    if (!this.config.mqtt.discovery?.enabled) {
      this.logger.info('MQTT Discovery is disabled, skipping discovery config')
      return
    }

    const device = this.config.mqtt.discovery.device
    const stateTopic = this.config.mqtt.publishing.topic

    try {
      await this.mqtt.publishDiscoveryConfig('sensor', 'online_status', {
        name: 'Nintnedo Switch Online Status',
        unique_id: 'nintendo_switch_online_status',
        state_topic: stateTopic,
        value_template: '{{ value_json.status }}',
        icon: 'mdi:nintendo-switch',
        device,
      })

      this.logger.info(
        'Published MQTT Discovery configuration for Nintendo Switch'
      )
    } catch (error) {
      this.logger.error(
        { error },
        'Failed to publish MQTT Discovery configuration'
      )
    }
  }

  public async removeDiscoveryConfigs() {
    // Check if discovery is enabled
    if (!this.config.mqtt.discovery?.enabled) {
      this.logger.info(
        'MQTT Discovery is disabled, skipping removal of configs'
      )
      return
    }

    try {
      await this.mqtt.removeDiscoveryConfig('sensor', 'online_status')
    } catch (error) {
      this.logger.error(
        { error },
        'Failed to remove MQTT Discovery configuration'
      )
      throw error
    }
  }
}
