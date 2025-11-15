/**
 * Webflow CMS Connector
 */

import axios from 'axios';
import { BaseConnector, ConnectorCapability, ConnectorRequest, ConnectorResponse, AuthStatus } from './base.connector.js';

export class WebflowConnector extends BaseConnector {
  name = 'webflow_cms';
  private apiKey?: string;
  private baseUrl = 'https://api.webflow.com';

  setCredentials(credentials: { apiKey: string }): void {
    this.apiKey = credentials.apiKey;
    this.credentials = credentials;
  }

  getCapabilities(): ConnectorCapability {
    return {
      connector_name: 'webflow_cms',
      display_name: 'Webflow CMS',
      description: 'Manage Webflow CMS collections and items',
      category: 'cms',
      auth_type: 'api_key',
      operations: [
        {
          name: 'createItem',
          description: 'Create a new CMS item',
          required_params: [
            { name: 'collection', type: 'string', description: 'Collection ID or name', required: true },
            { name: 'fields', type: 'object', description: 'Item fields', required: true },
          ],
          optional_params: [
            { name: 'live', type: 'boolean', description: 'Publish immediately', default: false },
          ],
          response_schema: {
            id: 'string',
            slug: 'string',
            url: 'string',
            created_at: 'string',
          },
        },
        {
          name: 'updateItem',
          description: 'Update an existing CMS item',
          required_params: [
            { name: 'collection', type: 'string', description: 'Collection ID', required: true },
            { name: 'item_id', type: 'string', description: 'Item ID', required: true },
            { name: 'fields', type: 'object', description: 'Fields to update', required: true },
          ],
          response_schema: {
            id: 'string',
            updated_at: 'string',
          },
        },
        {
          name: 'publishSite',
          description: 'Publish a Webflow site',
          required_params: [
            { name: 'site_id', type: 'string', description: 'Site ID', required: true },
          ],
          optional_params: [
            { name: 'domains', type: 'array', description: 'Specific domains to publish', default: [] },
          ],
          response_schema: {
            queued: 'boolean',
            publish_time: 'string',
          },
        },
      ],
      rate_limits: {
        requests_per_second: 10,
        requests_per_hour: 60,
      },
    };
  }

  async checkAuthStatus(): Promise<AuthStatus> {
    if (!this.apiKey) {
      return {
        authenticated: false,
        missing_scopes: ['api_key'],
        auth_url: 'https://webflow.com/dashboard/account/integrations',
      };
    }

    try {
      const response = await axios.get(`${this.baseUrl}/user`, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'accept-version': '1.0.0',
        },
      });

      return {
        authenticated: response.status === 200,
        scopes: ['read', 'write'],
      };
    } catch (error) {
      return {
        authenticated: false,
        missing_scopes: ['valid_api_key'],
      };
    }
  }

  async request<T = any>(req: ConnectorRequest): Promise<ConnectorResponse<T>> {
    const validation = this.validateParams(req.operation, req.params);
    if (!validation.valid) {
      return {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid parameters',
          details: validation,
        },
      };
    }

    if (!this.apiKey) {
      return {
        success: false,
        error: {
          code: 'AUTH_ERROR',
          message: 'API key not configured',
        },
      };
    }

    try {
      switch (req.operation) {
        case 'createItem':
          return await this.createItem(req.params);
        case 'updateItem':
          return await this.updateItem(req.params);
        case 'publishSite':
          return await this.publishSite(req.params);
        default:
          return {
            success: false,
            error: {
              code: 'UNKNOWN_OPERATION',
              message: `Operation ${req.operation} not supported`,
            },
          };
      }
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'REQUEST_FAILED',
          message: error.message,
          details: error.response?.data,
        },
      };
    }
  }

  private async createItem(params: any): Promise<ConnectorResponse> {
    const response = await axios.post(
      `${this.baseUrl}/collections/${params.collection}/items`,
      {
        fields: params.fields,
        ...(params.live && { live: true }),
      },
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'accept-version': '1.0.0',
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: true,
      data: response.data,
    };
  }

  private async updateItem(params: any): Promise<ConnectorResponse> {
    const response = await axios.patch(
      `${this.baseUrl}/collections/${params.collection}/items/${params.item_id}`,
      { fields: params.fields },
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'accept-version': '1.0.0',
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: true,
      data: response.data,
    };
  }

  private async publishSite(params: any): Promise<ConnectorResponse> {
    const response = await axios.post(
      `${this.baseUrl}/sites/${params.site_id}/publish`,
      { domains: params.domains || [] },
      {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'accept-version': '1.0.0',
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: true,
      data: response.data,
    };
  }
}
