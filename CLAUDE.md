# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Nintendo Switch Online status tracker that integrates with Home Assistant via MQTT. The application monitors the online status of a Nintendo Switch device on a local network and publishes updates to an MQTT broker, enabling Home Assistant to track and automate based on device status.

## Common Commands

### Development
- `npm run dev` - Start development server with hot reload using tsx
- `npm run build` - Compile TypeScript to JavaScript
- `npm run typecheck` - Run TypeScript type checking without emitting
- `npm start` - Run the compiled application

### Code Quality
- `npm run lint` - Check code with ESLint
- `npm run lint:fix` - Automatically fix linting issues
- `npm run format` - Format code with Prettier

## Architecture Overview

### Core Layers

1. **Configuration Layer** (`src/utils/config-loader.ts`)
   - Loads YAML configuration from `config/config.yml`
   - Supports environment variable substitution in YAML (`${VAR_NAME}`)
   - Supports environment variable overrides with `APP_*` prefix (e.g., `APP_MQTT_BROKER_URL`)
   - Validates all configuration against type contracts before use
   - Applies sensible defaults for missing values

2. **Logging Layer** (`src/utils/logger.ts`)
   - Uses Pino logger with dual transport (console + optional file)
   - Supports JSON and pretty-print formatting
   - Must be initialized via `initializeLogger(config.logging)` before use
   - HTTP request logging via `pino-http` middleware in Express

3. **Services Layer** (`src/services/`)
   - **MQTTService** (`src/services/mqtt.ts`) - Manages MQTT broker connections and message publishing
     - Handles automatic reconnection with configurable backoff
     - Provides Home Assistant MQTT Discovery support for automatic sensor configuration
     - Exposes event hooks for reconnection scenarios (republishing state)
     - All publish operations are Promise-based for async/await usage
     - Connection state tracking via `isConnected()` method
     - Subscribe/unsubscribe with message callbacks
   - **DeviceDiscoveryService** (`src/services/deviceDiscovery.ts`) - Monitors Nintendo Switch device availability
     - Uses ICMP ping to detect device online status
     - Publishes status updates to configured MQTT topic
     - Registers reconnect handler to republish state after MQTT reconnection
     - Publishes/removes Home Assistant MQTT Discovery configurations
     - Single device support via static IP configuration

4. **Types Layer** (`src/types/`)
   - Centralized type definitions for configuration, errors, and domain models
   - Error hierarchy with standardized `AppError` base class for HTTP-compatible error responses
   - Includes specialized error types: `ValidationError`, `NotFoundError`, `ConflictError`, `UnauthorizedError`, `ForbiddenError`
   - All config types define the complete application configuration contract

### Configuration Structure

Configuration flows through these override layers (in order of precedence):

1. Environment variables with `APP_` prefix override everything
2. YAML file values override defaults
3. Hardcoded defaults provide fallbacks

Key configuration sections:
- `server` - HTTP server configuration (port and host)
- `switch` - Nintendo Switch network configuration (IP address)
- `mqtt` - Broker connection, publishing options, and Home Assistant Discovery settings
- `logging` - Logger level, format (JSON/pretty), and optional file output
- `timezone` - IANA timezone format for time-based operations

### Server Initialization Flow

The application entry point (`src/index.ts`) performs these steps:
1. Loads configuration (validates on load)
2. Initializes logger with config
3. Sets process timezone from config
4. Calls `startServer()` to initialize services and HTTP server
5. Handles startup errors with graceful exit

The server module (`src/server.ts`) performs these initialization steps:
1. Creates MQTTService and establishes broker connection
2. Creates DeviceDiscoveryService with MQTT service reference
3. Initializes device state (performs initial ping and publishes status)
4. Publishes Home Assistant MQTT Discovery configurations if enabled
5. Sets up Express HTTP server with middleware:
   - JSON body parser
   - Pino HTTP request logging
   - Health check endpoint (`/health`)
   - Root endpoint (`/`)
   - Error handling middleware
6. Starts HTTP server on configured host and port
7. Registers graceful shutdown handlers for SIGTERM and SIGINT

## MQTT Integration

### MQTT Service Features
- Connection management with event handlers for connect/disconnect/error/offline states
- Automatic reconnection with configurable period (default: 1000ms)
- Publish with customizable QoS (0, 1, 2) and retain flags
- Subscribe support with message callbacks
- Connection state tracking via `isConnected()` method
- Reconnect callback registration via `onReconnect()` for state republishing
- Home Assistant MQTT Discovery configuration publishing and removal

### Device Status Publishing
The DeviceDiscoveryService publishes Nintendo Switch online status to MQTT:
- Topic: Configured via `mqtt.publishing.topic` (e.g., `nintendo/switch/online_status`)
- Payload format: `{"status": "online"}` or `{"status": "offline"}`
- QoS and retain settings from configuration
- Automatically republishes state on MQTT reconnection
- Detection method: ICMP ping with 2-second timeout

### Home Assistant MQTT Discovery
The application automatically configures sensors in Home Assistant via MQTT Discovery:
- Discovery topic format: `{discovery_prefix}/{component}/{nodeId}/{objectId}/config`
- Default discovery prefix: `homeassistant`
- Creates a sensor entity: `sensor.nintendo_switch_online_status`
- Sensor configuration includes:
  - Device information (name, manufacturer, model, identifiers, software version)
  - State topic reference
  - Value template to extract status from JSON payload
  - Icon: `mdi:nintendo-switch`
- Uses retained messages (QoS 1) for persistence
- Can remove configurations by publishing empty messages via `removeDiscoveryConfigs()`

## Dependencies

### Runtime Dependencies
- **express** (v5.1.0) - HTTP server framework
- **mqtt** (v5.14.1) - MQTT client for broker communication
- **ping** (v1.0.0) - ICMP ping utility for device online detection
- **pino** (v10.1.0) - Fast JSON logger
- **pino-http** (v11.0.0) - HTTP request logging middleware
- **pino-pretty** (v13.1.2) - Pretty-print formatter for development
- **js-yaml** (v4.1.0) - YAML configuration file parser
- **node-cron** (v4.2.1) - Task scheduler (installed but not yet used)

### Development Dependencies
- **TypeScript** (v5.9.3) with strict mode enabled
- **tsx** (v4.20.6) - TypeScript execution and watch mode for development
- **ESLint** (v9.38.0) with TypeScript support
- **Prettier** (v3.6.2) for code formatting

## Development Notes

### Project Structure
```
src/
├── index.ts              # Application entry point
├── server.ts             # HTTP server and service initialization
├── services/
│   ├── index.ts         # Service exports
│   ├── mqtt.ts          # MQTT client service
│   └── deviceDiscovery.ts # Device status monitoring
├── types/
│   ├── index.ts         # Type exports
│   ├── config.ts        # Configuration type definitions
│   └── errors.ts        # Error classes and response formatting
└── utils/
    ├── config-loader.ts # Configuration loading and validation
    └── logger.ts        # Logger initialization and management
```

### Type Safety
- TypeScript strict mode is enabled
- All configuration is validated against types at runtime
- Path aliases enabled (`@/*` maps to `./src/*`)

### Error Handling
- Use `AppError` and its subclasses for application errors
- `formatErrorResponse()` converts errors to standardized JSON responses with timestamps
- Each error includes message, code, status code, and optional details

### Configuration in Development
1. Copy `config/config.yml.example` to `config/config.yml`
2. Update values for your local setup (MQTT broker URL, Switch IP, etc.)
3. Can override via environment variables: `APP_MQTT_BROKER_URL=mqtt://custom:1883 npm run dev`

## HTTP API

### Available Endpoints

#### `GET /health`
Health check endpoint that returns:
- Overall application health status (healthy/unhealthy)
- Current timestamp
- Uptime in seconds and human-readable format
- Service statuses:
  - MQTT connection status (connected/disconnected)

Response codes:
- 200: All services healthy
- 503: One or more services unhealthy

#### `GET /`
Root endpoint returning a simple status message

### Error Handling
- Centralized error middleware using `formatErrorResponse()`
- Standardized error response format with message, code, status, timestamp, and path
- Automatic logging of errors with context (path, method, status code)

## Current Limitations and Future Enhancements

### Implemented Features
✅ Application entry point with proper initialization flow
✅ Configuration loading with environment variable support
✅ Logger initialization with file and console transports
✅ MQTT service with connection management and auto-reconnection
✅ Home Assistant MQTT Discovery support
✅ Device online detection using ICMP ping
✅ Initial device state publishing on startup
✅ HTTP server with health check endpoint
✅ Error handling middleware
✅ Graceful shutdown handlers

### Not Yet Implemented
❌ Scheduled/periodic device status polling (currently only checks on startup)
❌ Configurable polling interval
❌ WebSocket support for real-time status updates
❌ Multiple device support (currently single device via static IP)
❌ Device auto-discovery on local network
❌ Historical status tracking or persistence
❌ Notification system for status changes

### Known Issues
- Minor typo in discovery config: "Nintnedo" instead of "Nintendo" (`src/services/deviceDiscovery.ts:85`)
- No periodic polling means status is only published once on startup and after MQTT reconnection
