/**
 * Connector Registry
 * Central registry for all available connectors
 */

import { BaseConnector, ConnectorCapability } from './base.connector.js';
import { WebflowConnector } from './webflow.connector.js';
import { SlackConnector } from './slack.connector.js';

export class ConnectorRegistry {
  private connectors: Map<string, BaseConnector> = new Map();

  constructor() {
    // Register all available connectors
    this.register(new WebflowConnector());
    this.register(new SlackConnector());
  }

  register(connector: BaseConnector): void {
    this.connectors.set(connector.name, connector);
  }

  get(name: string): BaseConnector | undefined {
    return this.connectors.get(name);
  }

  listConnectors(): ConnectorCapability[] {
    return Array.from(this.connectors.values()).map((connector) => connector.getCapabilities());
  }

  async checkAuthStatus(connectorName: string): Promise<any> {
    const connector = this.get(connectorName);
    if (!connector) {
      throw new Error(`Connector ${connectorName} not found`);
    }
    return await connector.checkAuthStatus();
  }

  async executeRequest(connectorName: string, operation: string, params: Record<string, any>): Promise<any> {
    const connector = this.get(connectorName);
    if (!connector) {
      throw new Error(`Connector ${connectorName} not found`);
    }
    return await connector.request({ operation, params });
  }

  setCredentials(connectorName: string, credentials: any): void {
    const connector = this.get(connectorName);
    if (!connector) {
      throw new Error(`Connector ${connectorName} not found`);
    }
    connector.setCredentials(credentials);
  }
}

// Singleton instance
export const connectorRegistry = new ConnectorRegistry();
