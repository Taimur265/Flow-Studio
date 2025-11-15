/**
 * Flow Validator
 * Validates flows for correctness, security, and completeness
 */

import { Flow, FlowValidationResult, ValidationError } from '../types/flow.types.js';
import { validateFlow } from '../schemas/flow.schema.js';
import { connectorRegistry } from '../connectors/registry.js';
import { templateEngine } from '../runtime/template-engine.js';

export class FlowValidator {
  /**
   * Validate a complete flow
   */
  async validate(flow: Flow): Promise<FlowValidationResult> {
    const errors: ValidationError[] = [];
    const warnings: Array<{ message: string; node_id?: string }> = [];

    // 1. Schema validation
    const schemaValidation = validateFlow(flow);
    if (!schemaValidation.success) {
      return {
        valid: false,
        errors: [
          {
            node_id: 'flow',
            advice: 'Flow does not match required schema',
          },
        ],
      };
    }

    // 2. Validate nodes
    for (const node of flow.nodes) {
      const nodeValidation = await this.validateNode(node, flow);
      if (nodeValidation.errors) {
        errors.push(...nodeValidation.errors);
      }
      if (nodeValidation.warnings) {
        warnings.push(...nodeValidation.warnings);
      }
    }

    // 3. Validate connections
    const connectionValidation = this.validateConnections(flow);
    if (connectionValidation.errors) {
      errors.push(...connectionValidation.errors);
    }

    // 4. Validate for security issues
    const securityValidation = this.validateSecurity(flow);
    if (securityValidation.errors) {
      errors.push(...securityValidation.errors);
    }
    if (securityValidation.warnings) {
      warnings.push(...securityValidation.warnings);
    }

    return {
      valid: errors.length === 0,
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Validate a single node
   */
  private async validateNode(
    node: any,
    flow: Flow
  ): Promise<{
    errors?: ValidationError[];
    warnings?: Array<{ message: string; node_id?: string }>;
  }> {
    const errors: ValidationError[] = [];
    const warnings: Array<{ message: string; node_id?: string }> = [];

    // Validate action nodes
    if (node.type === 'action') {
      if (!node.connector) {
        errors.push({
          node_id: node.id,
          missing_fields: ['connector'],
          advice: 'Action node must specify a connector',
        });
      } else {
        const connector = connectorRegistry.get(node.connector);
        if (!connector) {
          errors.push({
            node_id: node.id,
            advice: `Connector "${node.connector}" not found. Available connectors: ${connectorRegistry
              .listConnectors()
              .map((c) => c.connector_name)
              .join(', ')}`,
          });
        } else {
          // Validate operation exists
          const capabilities = connector.getCapabilities();
          const operation = capabilities.operations.find((op) => op.name === node.operation);

          if (!operation) {
            errors.push({
              node_id: node.id,
              advice: `Operation "${node.operation}" not found for connector "${node.connector}". Available operations: ${capabilities.operations
                .map((op) => op.name)
                .join(', ')}`,
            });
          } else {
            // Validate required parameters
            const missing: string[] = [];
            for (const param of operation.required_params) {
              if (!(param.name in node.params)) {
                missing.push(param.name);
              }
            }

            if (missing.length > 0) {
              errors.push({
                node_id: node.id,
                missing_fields: missing,
                advice: `Missing required parameters for operation "${node.operation}": ${missing.join(', ')}`,
              });
            }
          }

          // Check auth status
          const authStatus = await connector.checkAuthStatus();
          if (!authStatus.authenticated) {
            warnings.push({
              message: `Connector "${node.connector}" is not authenticated. Required scopes: ${authStatus.missing_scopes?.join(', ')}`,
              node_id: node.id,
            });
          }
        }
      }
    }

    // Validate template syntax in params
    const templateValidation = this.validateTemplates(node.params);
    if (templateValidation.errors.length > 0) {
      errors.push({
        node_id: node.id,
        invalid_fields: templateValidation.errors.map((err) => ({
          field: 'params',
          reason: err,
        })),
        advice: 'Fix template syntax errors in node parameters',
      });
    }

    return { errors: errors.length > 0 ? errors : undefined, warnings: warnings.length > 0 ? warnings : undefined };
  }

  /**
   * Validate flow connections
   */
  private validateConnections(flow: Flow): {
    errors?: ValidationError[];
  } {
    const errors: ValidationError[] = [];
    const nodeIds = new Set(flow.nodes.map((n) => n.id));

    for (const connection of flow.connections) {
      if (connection.from !== 'trigger' && !nodeIds.has(connection.from)) {
        errors.push({
          node_id: 'connection',
          advice: `Connection references non-existent node: ${connection.from}`,
        });
      }

      if (!nodeIds.has(connection.to)) {
        errors.push({
          node_id: 'connection',
          advice: `Connection references non-existent node: ${connection.to}`,
        });
      }
    }

    return { errors: errors.length > 0 ? errors : undefined };
  }

  /**
   * Validate for security issues
   */
  private validateSecurity(flow: Flow): {
    errors?: ValidationError[];
    warnings?: Array<{ message: string; node_id?: string }>;
  } {
    const errors: ValidationError[] = [];
    const warnings: Array<{ message: string; node_id?: string }> = [];

    // Check for potential secrets in params
    for (const node of flow.nodes) {
      const paramStr = JSON.stringify(node.params).toLowerCase();

      if (
        paramStr.includes('api_key') ||
        paramStr.includes('apikey') ||
        paramStr.includes('password') ||
        paramStr.includes('secret') ||
        paramStr.includes('token')
      ) {
        warnings.push({
          message: 'Node parameters may contain sensitive data. Ensure secrets are stored in vault and referenced via secret_ref',
          node_id: node.id,
        });
      }
    }

    return {
      errors: errors.length > 0 ? errors : undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
    };
  }

  /**
   * Validate template syntax
   */
  private validateTemplates(obj: any, path: string = ''): { errors: string[] } {
    const errors: string[] = [];

    if (typeof obj === 'string') {
      const validation = templateEngine.validate(obj);
      if (!validation.valid) {
        errors.push(...validation.errors.map((err) => `${path}: ${err}`));
      }
    } else if (Array.isArray(obj)) {
      obj.forEach((item, index) => {
        const itemErrors = this.validateTemplates(item, `${path}[${index}]`);
        errors.push(...itemErrors.errors);
      });
    } else if (obj !== null && typeof obj === 'object') {
      for (const [key, value] of Object.entries(obj)) {
        const keyPath = path ? `${path}.${key}` : key;
        const valueErrors = this.validateTemplates(value, keyPath);
        errors.push(...valueErrors.errors);
      }
    }

    return { errors };
  }
}

export const flowValidator = new FlowValidator();
