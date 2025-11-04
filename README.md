# Nintendo Switch Online Status Tracker for Home Assistant

A Node.js application that continuously monitors your Nintendo Switch's online status on your local network and publishes updates to an MQTT broker, enabling Home Assistant to track and automate based on device availability.

## Features

- **Continuous Device Monitoring** - Pings your Nintendo Switch every 5 seconds (configurable)
- **Debounced State Changes** - State only changes after 30 seconds of consistent status (prevents false alarms)
- **MQTT Integration** - Publishes status updates to your MQTT broker
- **Home Assistant MQTT Discovery** - Automatically configures a sensor in Home Assistant (no manual setup needed)
- **HTTP Health Check** - `/health` endpoint for monitoring application status
- **Configurable Settings** - YAML configuration with environment variable overrides
- **Production Logging** - Structured JSON logging with optional file output
- **Graceful Shutdown** - Properly stops polling and closes connections on shutdown

## How It Works

1. **Detection**: The app continuously pings your Nintendo Switch's configured IP address every 5 seconds
2. **Debouncing**: State changes are only published to MQTT after the device has been in the new state for 30 seconds
3. **Publishing**: Status updates are published to MQTT with a JSON payload: `{"status": "online"}` or `{"status": "offline"}`
4. **Home Assistant**: Automatically discovers and creates a sensor entity that Home Assistant can use for automations

### Example Timeline
```
T=0s:   App starts → Device is online → Publishes: online
T=10s:  Device goes offline → Stability timer resets
T=40s:  Device offline for 30+ seconds → Publishes: offline
T=50s:  Device comes back online → Stability timer resets
T=80s:  Device online for 30+ seconds → Publishes: online
```

## Prerequisites

- **Node.js** 25.0.0 or higher (specified in `package.json`)
- **MQTT Broker** (Mosquitto, Home Assistant's built-in broker, etc.)
- **Nintendo Switch** with a static IP address on your local network
- **Home Assistant** (optional, but recommended)

## Installation

### 1. Clone or Download the Repository

```bash
git clone <repository-url>
cd nintendo-switch-online-tracker-ha
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure the Application

Copy the example configuration and customize it:

```bash
cp config/config.yml.example config/config.yml
```

Edit `config/config.yml` with your settings. See [Configuration](#configuration) section below.

### 4. Build the Application

```bash
npm run build
```

## Configuration

### Basic Setup

Edit `config/config.yml`:

```yaml
# Server settings
server:
  port: 3000
  host: "0.0.0.0"

# Switch settings
switch:
  ip: "192.168.1.10"  # Your Nintendo Switch's static IP
  polling:
    interval: 5000    # Milliseconds between pings

# MQTT settings
mqtt:
  broker:
    url: "mqtt://your-mqtt-broker:1883"
    username: "mqtt_user"          # Leave empty if no auth
    password: "mqtt_password"      # Leave empty if no auth
  publishing:
    topic: "nintendo/switch/online_status"
    qos: 1              # 0, 1, or 2
    retain: true        # Retain last message
  discovery:
    enabled: true       # Auto-configure in Home Assistant
    prefix: "homeassistant"

# Logging settings
logging:
  level: "info"         # trace, debug, info, warn, error
  format: "json"        # json or pretty
  file:
    enabled: false      # Set to true to log to file
    path: "./logs/app.log"
    maxSize: "10m"
    maxFiles: 5

# Timezone (IANA format)
timezone: "America/New_York"
```

### Configuration Options

#### Server Configuration
- `server.port` (1-65535, default: 3000) - HTTP server port
- `server.host` (default: "0.0.0.0") - HTTP server binding address

#### Switch Configuration
- `switch.ip` (required) - Static IP address of your Nintendo Switch
- `switch.polling.interval` (ms, default: 5000) - Polling frequency in milliseconds

#### MQTT Configuration
- `mqtt.broker.url` (required) - MQTT broker URL (e.g., `mqtt://localhost:1883`)
- `mqtt.broker.username` - MQTT username (optional)
- `mqtt.broker.password` - MQTT password (optional)
- `mqtt.options.keepalive` (seconds, default: 60) - MQTT keep-alive interval
- `mqtt.options.reconnectPeriod` (ms, default: 1000) - Auto-reconnect interval
- `mqtt.options.connectTimeout` (ms, default: 30000) - Connection timeout
- `mqtt.publishing.topic` (default: "nintendo/switch/online_status") - MQTT topic for status
- `mqtt.publishing.qos` (0-2, default: 1) - MQTT Quality of Service
- `mqtt.publishing.retain` (true/false, default: true) - Retain messages on broker
- `mqtt.discovery.enabled` (true/false, default: true) - Enable Home Assistant MQTT Discovery
- `mqtt.discovery.prefix` (default: "homeassistant") - Home Assistant discovery prefix
- `mqtt.discovery.device` - Device metadata for Home Assistant

#### Logging Configuration
- `logging.level` - Log level (trace, debug, info, warn, error)
- `logging.format` - Output format (json, pretty)
- `logging.file.enabled` - Enable file logging
- `logging.file.path` - Log file path
- `logging.file.maxSize` - Maximum log file size
- `logging.file.maxFiles` - Number of log files to keep

#### Timezone
- `timezone` - IANA timezone format (e.g., "America/New_York", "Europe/London")

### Environment Variable Overrides

Any configuration can be overridden with environment variables using the `APP_` prefix:

```bash
# Override MQTT broker
APP_MQTT_BROKER_URL=mqtt://custom:1883 npm start

# Override polling interval (3000ms = 3 seconds)
APP_SWITCH_POLLING_INTERVAL=3000 npm start

# Override log level
APP_LOGGING_LEVEL=debug npm start

# Multiple overrides
APP_SWITCH_IP=192.168.1.50 APP_MQTT_BROKER_URL=mqtt://broker:1883 npm start
```

### Environment Variable List

- `APP_SERVER_PORT`
- `APP_SERVER_HOST`
- `APP_SWITCH_IP`
- `APP_SWITCH_POLLING_INTERVAL`
- `APP_MQTT_BROKER_URL`
- `APP_MQTT_BROKER_USERNAME`
- `APP_MQTT_BROKER_PASSWORD`
- `APP_MQTT_OPTIONS_KEEPALIVE`
- `APP_MQTT_OPTIONS_RECONNECT_PERIOD`
- `APP_MQTT_OPTIONS_CONNECT_TIMEOUT`
- `APP_MQTT_PUBLISHING_TOPIC`
- `APP_MQTT_PUBLISHING_QOS`
- `APP_MQTT_PUBLISHING_RETAIN`
- `APP_LOGGING_LEVEL`
- `APP_LOGGING_FORMAT`
- `APP_LOGGING_FILE_ENABLED`
- `APP_LOGGING_FILE_PATH`
- `APP_TIMEZONE`

## Running the Application

### Development Mode

Run with hot-reload:

```bash
npm run dev
```

### Production Mode

Build and run:

```bash
npm run build
npm start
```

### Docker

Running the application in Docker ensures consistency across different environments.

#### Step 1: Create a Dockerfile

Create a file named `Dockerfile` in the project root:

```dockerfile
# Build stage
FROM node:25-alpine AS builder

WORKDIR /build

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

# Runtime stage
FROM node:25-alpine

WORKDIR /app

RUN apk add --no-cache iputils

COPY package*.json ./
RUN npm ci --only=production

COPY --from=builder /build/dist ./dist

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

#### Step 2: Build the Docker Image

```bash
docker build -t nintendo-switch-tracker:latest .
```

To build with a specific version tag:

```bash
docker build -t nintendo-switch-tracker:1.0.0 .
```

#### Step 3: Run the Container

**Basic run command:**

```bash
docker run -d \
  --name nintendo-switch-tracker \
  -p 3000:3000 \
  -v $(pwd)/config:/app/config \
  nintendo-switch-tracker:latest
```

**Run with environment variables:**

```bash
docker run -d \
  --name nintendo-switch-tracker \
  -p 3000:3000 \
  -v $(pwd)/config:/app/config \
  -e APP_MQTT_BROKER_URL=mqtt://mqtt-broker:1883 \
  -e APP_SWITCH_IP=192.168.1.10 \
  -e APP_LOGGING_LEVEL=debug \
  nintendo-switch-tracker:latest
```

**Run with log file output:**

```bash
docker run -d \
  --name nintendo-switch-tracker \
  -p 3000:3000 \
  -v $(pwd)/config:/app/config \
  -v $(pwd)/logs:/app/logs \
  -e APP_LOGGING_FILE_ENABLED=true \
  nintendo-switch-tracker:latest
```

**Run with network access to local services:**

```bash
docker run -d \
  --name nintendo-switch-tracker \
  -p 3000:3000 \
  --network host \
  -v $(pwd)/config:/app/config \
  nintendo-switch-tracker:latest
```

#### Container Management Commands

**View logs:**

```bash
docker logs nintendo-switch-tracker
docker logs -f nintendo-switch-tracker  # Follow logs in real-time
```

**Check container status:**

```bash
docker ps | grep nintendo-switch-tracker
```

**Test health endpoint:**

```bash
docker exec nintendo-switch-tracker curl http://localhost:3000/health
```

**Stop container:**

```bash
docker stop nintendo-switch-tracker
```

**Start container:**

```bash
docker start nintendo-switch-tracker
```

**Remove container:**

```bash
docker stop nintendo-switch-tracker
docker rm nintendo-switch-tracker
```

**View resource usage:**

```bash
docker stats nintendo-switch-tracker
```

#### Docker Compose (Recommended)

For easier management, use Docker Compose. Create a `docker-compose.yml` file:

```yaml
version: '3.8'

services:
  nintendo-switch-tracker:
    build:
      context: .
      dockerfile: Dockerfile
    image: nintendo-switch-tracker:latest
    container_name: nintendo-switch-tracker
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./config:/app/config
      - ./logs:/app/logs
    environment:
      - APP_MQTT_BROKER_URL=mqtt://mosquitto:1883
      - APP_SWITCH_IP=192.168.1.10
      - APP_LOGGING_LEVEL=info
      - APP_LOGGING_FILE_ENABLED=true
    depends_on:
      - mosquitto
    networks:
      - switch-network

  mosquitto:
    image: eclipse-mosquitto:latest
    container_name: mosquitto
    restart: unless-stopped
    ports:
      - "1883:1883"
      - "9001:9001"
    volumes:
      - ./mosquitto/config:/mosquitto/config
      - mosquitto_data:/mosquitto/data
      - mosquitto_logs:/mosquitto/log
    networks:
      - switch-network

volumes:
  mosquitto_data:
  mosquitto_logs:

networks:
  switch-network:
    driver: bridge
```

**Build and start with Docker Compose:**

```bash
# Build the image and start all services
docker-compose up -d

# View logs
docker-compose logs -f nintendo-switch-tracker

# Stop services
docker-compose down

# Rebuild after code changes
docker-compose up -d --build
```

#### Docker with Home Assistant

If running Home Assistant in Docker, use the same network:

```yaml
version: '3.8'

services:
  nintendo-switch-tracker:
    build: ./nintendo-switch-tracker
    image: nintendo-switch-tracker:latest
    container_name: nintendo-switch-tracker
    restart: unless-stopped
    ports:
      - "3000:3000"
    volumes:
      - ./nintendo-switch-tracker/config:/app/config
    environment:
      - APP_MQTT_BROKER_URL=mqtt://homeassistant:1883
      - APP_SWITCH_IP=192.168.1.10
    networks:
      - homeassistant

networks:
  homeassistant:
    external: true
```

First, create the Home Assistant network (if using standalone Docker):

```bash
docker network create homeassistant
```

Then start the container on the same network as Home Assistant.

#### Troubleshooting Docker

**Container exits immediately:**

```bash
docker logs nintendo-switch-tracker
```

Check the error messages and ensure:
- `config/config.yml` exists and is valid
- MQTT broker is reachable from the container
- Configuration values are correct

**Cannot reach MQTT broker:**

Use the container's network name instead of `localhost`:
- `mqtt://mosquitto:1883` (if using docker-compose)
- `mqtt://host.docker.internal:1883` (if broker is on host machine)

**Permission denied on volume mounts:**

Ensure the volume directories exist and are readable:

```bash
mkdir -p config logs
chmod 755 config logs
```

**Build fails:**

Clear Docker cache and rebuild:

```bash
docker build --no-cache -t nintendo-switch-tracker:latest .
```

## API Endpoints

### Health Check

**GET /health**

Returns application health status and service information.

**Response (200 - Healthy):**
```json
{
  "status": "healthy",
  "timestamp": "2024-10-31T12:34:56.789Z",
  "uptime": {
    "seconds": 3661,
    "human": "1h 1m 1s"
  },
  "services": {
    "mqtt": {
      "status": "connected"
    }
  }
}
```

**Response (503 - Unhealthy):**
```json
{
  "status": "unhealthy",
  "timestamp": "2024-10-31T12:34:56.789Z",
  "error": "MQTT connection failed"
}
```

### Root Endpoint

**GET /**

Simple status message confirming the API is running.

## MQTT Integration

### Publishing

The application publishes Nintendo Switch online status to MQTT:

**Topic:** `nintendo/switch/online_status` (configurable)

**Message Format:**
```json
{
  "status": "online"
}
```

or

```json
{
  "status": "offline"
}
```

**Message Properties:**
- **QoS:** 1 (configurable)
- **Retain:** true (configurable)

### Subscribing

You can subscribe to the status topic to receive updates:

```bash
mosquitto_sub -h localhost -t "nintendo/switch/online_status"
```

## Home Assistant Integration

### Automatic Discovery (Recommended)

When `mqtt.discovery.enabled` is set to `true` (default), the application automatically publishes a discovery configuration to Home Assistant.

**Discovery Topic:** `homeassistant/sensor/nintendo_switch/online_status/config`

Home Assistant will automatically create a sensor entity: **`sensor.nintendo_switch_online_status`**

The sensor shows:
- State: `online` or `offline`
- Attributes: Device information (manufacturer, model, etc.)

### Manual Configuration (If Discovery is Disabled)

Add this to your `configuration.yaml`:

```yaml
mqtt:
  sensor:
    - name: "Nintendo Switch Online Status"
      unique_id: "nintendo_switch_online_status"
      state_topic: "nintendo/switch/online_status"
      value_template: "{{ value_json.status }}"
      payload_on: "online"
      payload_off: "offline"
      icon: mdi:nintendo-switch
      device:
        name: "Nintendo Switch"
        manufacturer: "Nintendo"
        model: "Switch"
        identifiers:
          - "nintendo_switch_online_status"
```

### Example Automations

Turn on a light when the Switch comes online:

```yaml
automation:
  - alias: "Switch Came Online"
    trigger:
      platform: mqtt
      topic: "nintendo/switch/online_status"
      payload: '{"status":"online"}'
    action:
      - service: light.turn_on
        target:
          entity_id: light.living_room
        data:
          brightness: 255
```

Notify when the Switch goes offline:

```yaml
automation:
  - alias: "Switch Went Offline"
    trigger:
      platform: state
      entity_id: sensor.nintendo_switch_online_status
      to: "offline"
    action:
      - service: notify.mobile_app_your_phone
        data:
          message: "Your Nintendo Switch went offline"
```

## Development

### Project Structure

```
src/
├── index.ts              # Application entry point
├── server.ts             # HTTP server setup and initialization
├── services/
│   ├── index.ts         # Service exports
│   ├── mqtt.ts          # MQTT client service
│   └── deviceDiscovery.ts # Device monitoring and status publishing
├── types/
│   ├── index.ts         # Type exports
│   ├── config.ts        # Configuration types
│   └── errors.ts        # Error classes and formatting
└── utils/
    ├── config-loader.ts # Configuration loading and validation
    └── logger.ts        # Logger setup and management
```

### Available Commands

```bash
# Development with hot reload
npm run dev

# Type checking
npm run typecheck

# Linting
npm run lint

# Fix linting issues
npm run lint:fix

# Format code
npm run format

# Build
npm run build

# Run compiled application
npm start
```

### Code Quality

The project uses:
- **TypeScript** with strict mode enabled
- **ESLint** for code quality
- **Prettier** for code formatting
- **Type-safe configuration** with runtime validation

All code must pass type checking and linting before being committed.

## Troubleshooting

### Application won't start

**Error:** `Configuration file not found: config/config.yml`

**Solution:** Copy the example config:
```bash
cp config/config.yml.example config/config.yml
```

### Can't connect to MQTT broker

**Error:** `MQTT connection error`

**Check:**
1. MQTT broker is running and accessible
2. Broker URL is correct (e.g., `mqtt://localhost:1883`)
3. Username and password are correct (if required)
4. Network connectivity between application and broker

**Debug:** Set `APP_LOGGING_LEVEL=debug` to see detailed connection logs

### Nintendo Switch not being detected

**Error:** Device shows `offline` but you know it's online

**Check:**
1. Nintendo Switch has a static IP address configured
2. IP address in config matches actual Switch IP
3. Network connectivity - try pinging the Switch:
   ```bash
   ping 192.168.1.10  # Use your Switch's IP
   ```
4. Polling interval might be too aggressive - try increasing to `10000` (10 seconds)

### High CPU or Network Usage

**Solution:** Increase the polling interval in config:

```yaml
switch:
  polling:
    interval: 10000  # Increase from default 5000 (5 seconds)
```

### MQTT messages not appearing in Home Assistant

**Check:**
1. MQTT integration is configured in Home Assistant
2. Home Assistant can connect to the same MQTT broker
3. Discovery prefix matches in Home Assistant settings
4. Check Home Assistant logs for MQTT integration errors
5. Verify the sensor entity exists: `sensor.nintendo_switch_online_status`

### Logs not being written to file

**Solution:** Ensure logging file is enabled and path is writable:

```yaml
logging:
  file:
    enabled: true
    path: "./logs/app.log"  # Must be writable directory
```

Create the logs directory if it doesn't exist:
```bash
mkdir -p logs
```

## License

MIT License - See LICENSE file for details

## Author

Bert Oja

## Contributing

Feel free to submit issues and enhancement requests!

## Support

For issues, questions, or feature requests, please open an issue on the GitHub repository.
