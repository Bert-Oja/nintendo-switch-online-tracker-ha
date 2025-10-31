// deviceDiscovery.ts - Service to discover Nintendo Switch devices on the local network
// Current support is for one device, configured via static IP in config file
// This service exposes the sensors to Home Assistant via MQTT Discovery
import ping from 'ping'

import { AppConfig } from '@/types'
import { getLogger } from '@/utils/logger'

import { MQTTService } from './mqtt'

const DEBOUNCE_DELAY_MS = 30000 // 30 seconds

export class DeviceDiscoveryService {
  private logger = getLogger()
  private pollingInterval: NodeJS.Timeout | null = null
  private lastRawState: boolean | null = null
  private currentPublishedState: boolean | null = null
  private stateStableTimestamp: number | null = null

  constructor(
    private mqtt: MQTTService,
    private config: AppConfig
  ) {
    // Setup MQTT reconnect handler to republish state
    this.mqtt.onReconnect(async () => {
      this.logger.info('MQTT reconnected, republishing current state...')
      try {
        if (this.currentPublishedState !== null) {
          await this.publishStatusToMQTT(this.currentPublishedState)
        }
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
   * Publish status to MQTT broker
   */
  private async publishStatusToMQTT(isOnline: boolean): Promise<void> {
    const payload = {
      status: isOnline ? 'online' : 'offline',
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
   * Initialize state on first run - publishes immediately
   */
  async initializeState() {
    const currentState = await this.isDeviceOnline()
    this.lastRawState = currentState
    this.currentPublishedState = currentState
    this.stateStableTimestamp = Date.now()

    await this.publishStatusToMQTT(currentState)
    this.logger.info(
      { status: currentState ? 'online' : 'offline' },
      'Initial device state published'
    )
  }

  /**
   * Start polling the device status
   * Polls every interval and updates MQTT when state is stable for 30 seconds
   */
  public startPolling(): void {
    if (this.pollingInterval !== null) {
      this.logger.warn('Polling already started')
      return
    }

    const pollingInterval = this.config.switch.polling.interval

    this.pollingInterval = setInterval(async () => {
      try {
        const rawState = await this.isDeviceOnline()

        // State changed
        if (rawState !== this.lastRawState) {
          this.logger.debug(
            { newState: rawState ? 'online' : 'offline' },
            'Device state changed'
          )
          this.lastRawState = rawState
          this.stateStableTimestamp = Date.now()
          return
        }

        // State is stable, check if 30 seconds have passed
        if (
          this.stateStableTimestamp !== null &&
          Date.now() - this.stateStableTimestamp >= DEBOUNCE_DELAY_MS
        ) {
          // State has been stable for 30+ seconds
          if (rawState !== this.currentPublishedState) {
            this.logger.info(
              {
                previousState: this.currentPublishedState
                  ? 'online'
                  : 'offline',
                newState: rawState ? 'online' : 'offline',
              },
              'Device state stable for 30 seconds, publishing update'
            )
            this.currentPublishedState = rawState
            await this.publishStatusToMQTT(rawState)
          }
        }
      } catch (error) {
        this.logger.error({ error }, 'Error during device polling')
      }
    }, pollingInterval)

    this.logger.info(
      { interval: pollingInterval, debounceDelay: DEBOUNCE_DELAY_MS },
      'Device polling started'
    )
  }

  /**
   * Stop polling the device
   */
  public stopPolling(): void {
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval)
      this.pollingInterval = null
      this.logger.info('Device polling stopped')
    }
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
        name: 'Nintendo Switch Online Status',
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
