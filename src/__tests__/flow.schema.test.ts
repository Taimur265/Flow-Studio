/**
 * Tests for Flow Schema Validation
 */

import { describe, it, expect } from 'vitest';
import { validateFlow } from '../schemas/flow.schema.js';

describe('Flow Schema Validation', () => {
  it('should validate a complete valid flow', () => {
    const validFlow = {
      flow_id: null,
      name: 'Test Flow',
      description: 'A test flow',
      trigger: {
        type: 'manual',
        config: {},
      },
      nodes: [
        {
          id: 'n1',
          type: 'action',
          name: 'Test Action',
          connector: 'slack',
          operation: 'postMessage',
          params: {
            channel: '#test',
            text: 'Hello',
          },
        },
      ],
      connections: [
        {
          from: 'trigger',
          to: 'n1',
        },
      ],
      metadata: {
        owner: 'test@example.com',
        created_at: '2025-11-15T00:00:00Z',
        version: 1,
      },
    };

    const result = validateFlow(validFlow);
    expect(result.success).toBe(true);
  });

  it('should reject flow with missing required fields', () => {
    const invalidFlow = {
      flow_id: null,
      name: 'Test Flow',
      // Missing description, trigger, nodes, etc.
    };

    const result = validateFlow(invalidFlow);
    expect(result.success).toBe(false);
  });

  it('should reject flow with invalid trigger type', () => {
    const invalidFlow = {
      flow_id: null,
      name: 'Test Flow',
      description: 'A test flow',
      trigger: {
        type: 'invalid_type',
        config: {},
      },
      nodes: [],
      connections: [],
      metadata: {
        owner: 'test@example.com',
        created_at: '2025-11-15T00:00:00Z',
        version: 1,
      },
    };

    const result = validateFlow(invalidFlow);
    expect(result.success).toBe(false);
  });

  it('should reject flow with invalid node type', () => {
    const invalidFlow = {
      flow_id: null,
      name: 'Test Flow',
      description: 'A test flow',
      trigger: {
        type: 'manual',
        config: {},
      },
      nodes: [
        {
          id: 'n1',
          type: 'invalid_node_type',
          name: 'Test',
          connector: null,
          operation: null,
          params: {},
        },
      ],
      connections: [],
      metadata: {
        owner: 'test@example.com',
        created_at: '2025-11-15T00:00:00Z',
        version: 1,
      },
    };

    const result = validateFlow(invalidFlow);
    expect(result.success).toBe(false);
  });
});
