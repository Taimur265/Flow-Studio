/**
 * Base Connector Interface and Abstract Class
 */

export interface AuthStatus {
  authenticated: boolean;
  scopes?: string[];
  missing_scopes?: string[];
  auth_url?: string;
  expires_at?: string;
}

export interface ConnectorOperation {
  name: string;
  description: string;
  required_params: Array<{
    name: string;
    type: string;
    description: string;
    required: boolean;
  }>;
  optional_params?: Array<{
    name: string;
    type: string;
    description: string;
    default?: any;
  }>;
  response_schema: Record<string, string>;
}

export interface ConnectorCapability {
  connector_name: string;
  display_name: string;
  description: string;
  category: 'cms' | 'communication' | 'storage' | 'hosting' | 'analytics' | 'other';
  auth_type: 'api_key' | 'oauth2' | 'bearer' | 'basic' | 'none';
  operations: ConnectorOperation[];
  rate_limits?: {
    requests_per_second?: number;
    requests_per_hour?: number;
  };
}

export interface ConnectorRequest {
  operation: string;
  params: Record<string, any>;
  idempotency_key?: string;
}

export interface ConnectorResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  metadata?: {
    request_id?: string;
    rate_limit_remaining?: number;
  };
}

export abstract class BaseConnector {
  abstract name: string;
  protected credentials?: any;

  abstract getCapabilities(): ConnectorCapability;
  abstract checkAuthStatus(): Promise<AuthStatus>;
  abstract request<T = any>(req: ConnectorRequest): Promise<ConnectorResponse<T>>;

  setCredentials(credentials: any): void {
    this.credentials = credentials;
  }

  protected validateParams(
    operation: string,
    params: Record<string, any>
  ): { valid: boolean; missing?: string[]; invalid?: Array<{ field: string; reason: string }> } {
    const capabilities = this.getCapabilities();
    const op = capabilities.operations.find((o) => o.name === operation);

    if (!op) {
      return { valid: false, invalid: [{ field: 'operation', reason: 'Operation not found' }] };
    }

    const missing: string[] = [];
    const invalid: Array<{ field: string; reason: string }> = [];

    for (const param of op.required_params) {
      if (!(param.name in params) || params[param.name] === undefined || params[param.name] === null) {
        missing.push(param.name);
      }
    }

    if (missing.length > 0) {
      return { valid: false, missing };
    }

    return { valid: true };
  }
}
