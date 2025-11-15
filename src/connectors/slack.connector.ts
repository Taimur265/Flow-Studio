/**
 * Slack Connector
 */

import axios from 'axios';
import { BaseConnector, ConnectorCapability, ConnectorRequest, ConnectorResponse, AuthStatus } from './base.connector.js';

export class SlackConnector extends BaseConnector {
  name = 'slack';
  private botToken?: string;
  private baseUrl = 'https://slack.com/api';

  setCredentials(credentials: { botToken: string }): void {
    this.botToken = credentials.botToken;
    this.credentials = credentials;
  }

  getCapabilities(): ConnectorCapability {
    return {
      connector_name: 'slack',
      display_name: 'Slack',
      description: 'Send messages and interact with Slack workspace',
      category: 'communication',
      auth_type: 'bearer',
      operations: [
        {
          name: 'postMessage',
          description: 'Post a message to a channel',
          required_params: [
            { name: 'channel', type: 'string', description: 'Channel ID or name', required: true },
            { name: 'text', type: 'string', description: 'Message text', required: true },
          ],
          optional_params: [
            { name: 'username', type: 'string', description: 'Bot username', default: undefined },
            { name: 'icon_emoji', type: 'string', description: 'Icon emoji', default: undefined },
            { name: 'blocks', type: 'array', description: 'Block Kit blocks', default: undefined },
          ],
          response_schema: {
            ok: 'boolean',
            channel: 'string',
            ts: 'string',
            message: 'object',
          },
        },
        {
          name: 'updateMessage',
          description: 'Update an existing message',
          required_params: [
            { name: 'channel', type: 'string', description: 'Channel ID', required: true },
            { name: 'ts', type: 'string', description: 'Message timestamp', required: true },
            { name: 'text', type: 'string', description: 'Updated text', required: true },
          ],
          response_schema: {
            ok: 'boolean',
            channel: 'string',
            ts: 'string',
          },
        },
        {
          name: 'uploadFile',
          description: 'Upload a file to Slack',
          required_params: [
            { name: 'channels', type: 'string', description: 'Comma-separated channel IDs', required: true },
            { name: 'content', type: 'string', description: 'File content', required: true },
            { name: 'filename', type: 'string', description: 'Filename', required: true },
          ],
          optional_params: [
            { name: 'title', type: 'string', description: 'File title', default: undefined },
            { name: 'initial_comment', type: 'string', description: 'Initial comment', default: undefined },
          ],
          response_schema: {
            ok: 'boolean',
            file: 'object',
          },
        },
      ],
      rate_limits: {
        requests_per_second: 1,
      },
    };
  }

  async checkAuthStatus(): Promise<AuthStatus> {
    if (!this.botToken) {
      return {
        authenticated: false,
        missing_scopes: ['bot_token'],
        auth_url: 'https://api.slack.com/apps',
      };
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/auth.test`,
        {},
        {
          headers: {
            Authorization: `Bearer ${this.botToken}`,
          },
        }
      );

      return {
        authenticated: response.data.ok,
        scopes: ['chat:write', 'files:write'],
      };
    } catch (error) {
      return {
        authenticated: false,
        missing_scopes: ['valid_token'],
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

    if (!this.botToken) {
      return {
        success: false,
        error: {
          code: 'AUTH_ERROR',
          message: 'Bot token not configured',
        },
      };
    }

    try {
      switch (req.operation) {
        case 'postMessage':
          return await this.postMessage(req.params);
        case 'updateMessage':
          return await this.updateMessage(req.params);
        case 'uploadFile':
          return await this.uploadFile(req.params);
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

  private async postMessage(params: any): Promise<ConnectorResponse> {
    const response = await axios.post(
      `${this.baseUrl}/chat.postMessage`,
      {
        channel: params.channel,
        text: params.text,
        ...(params.username && { username: params.username }),
        ...(params.icon_emoji && { icon_emoji: params.icon_emoji }),
        ...(params.blocks && { blocks: params.blocks }),
      },
      {
        headers: {
          Authorization: `Bearer ${this.botToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: response.data.ok,
      data: response.data,
    };
  }

  private async updateMessage(params: any): Promise<ConnectorResponse> {
    const response = await axios.post(
      `${this.baseUrl}/chat.update`,
      {
        channel: params.channel,
        ts: params.ts,
        text: params.text,
      },
      {
        headers: {
          Authorization: `Bearer ${this.botToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: response.data.ok,
      data: response.data,
    };
  }

  private async uploadFile(params: any): Promise<ConnectorResponse> {
    const response = await axios.post(
      `${this.baseUrl}/files.upload`,
      {
        channels: params.channels,
        content: params.content,
        filename: params.filename,
        ...(params.title && { title: params.title }),
        ...(params.initial_comment && { initial_comment: params.initial_comment }),
      },
      {
        headers: {
          Authorization: `Bearer ${this.botToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return {
      success: response.data.ok,
      data: response.data,
    };
  }
}
