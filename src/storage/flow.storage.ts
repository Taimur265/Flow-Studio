/**
 * Flow Storage Layer
 * In-memory storage with JSON file persistence (can be extended to use database)
 */

import { Flow } from '../types/flow.types.js';
import { nanoid } from 'nanoid';
import fs from 'fs/promises';
import path from 'path';

export class FlowStorage {
  private flows: Map<string, Flow> = new Map();
  private storagePath: string;

  constructor(storagePath: string = './data/flows') {
    this.storagePath = storagePath;
  }

  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await this.loadFlows();
    } catch (error) {
      console.error('Failed to initialize flow storage:', error);
    }
  }

  async saveFlow(flow: Flow): Promise<string> {
    // Generate flow_id if not present
    if (!flow.flow_id) {
      flow.flow_id = nanoid();
      flow.metadata.created_at = new Date().toISOString();
      flow.metadata.version = 1;
    } else {
      flow.metadata.updated_at = new Date().toISOString();
      flow.metadata.version += 1;
    }

    this.flows.set(flow.flow_id, flow);
    await this.persistFlow(flow);
    return flow.flow_id;
  }

  async loadFlow(flowId: string): Promise<Flow | null> {
    return this.flows.get(flowId) || null;
  }

  async deleteFlow(flowId: string): Promise<boolean> {
    const deleted = this.flows.delete(flowId);
    if (deleted) {
      try {
        await fs.unlink(path.join(this.storagePath, `${flowId}.json`));
      } catch (error) {
        console.error(`Failed to delete flow file ${flowId}:`, error);
      }
    }
    return deleted;
  }

  async listFlows(filter?: { owner?: string; tags?: string[] }): Promise<Flow[]> {
    let flows = Array.from(this.flows.values());

    if (filter?.owner) {
      flows = flows.filter((f) => f.metadata.owner === filter.owner);
    }

    if (filter?.tags && filter.tags.length > 0) {
      flows = flows.filter((f) =>
        filter.tags!.some((tag) => f.metadata.tags?.includes(tag))
      );
    }

    return flows;
  }

  async searchFlows(query: string): Promise<Flow[]> {
    const lowerQuery = query.toLowerCase();
    return Array.from(this.flows.values()).filter(
      (flow) =>
        flow.name.toLowerCase().includes(lowerQuery) ||
        flow.description.toLowerCase().includes(lowerQuery)
    );
  }

  private async persistFlow(flow: Flow): Promise<void> {
    const filePath = path.join(this.storagePath, `${flow.flow_id}.json`);
    await fs.writeFile(filePath, JSON.stringify(flow, null, 2), 'utf-8');
  }

  private async loadFlows(): Promise<void> {
    try {
      const files = await fs.readdir(this.storagePath);
      const jsonFiles = files.filter((f) => f.endsWith('.json'));

      for (const file of jsonFiles) {
        try {
          const content = await fs.readFile(path.join(this.storagePath, file), 'utf-8');
          const flow: Flow = JSON.parse(content);
          if (flow.flow_id) {
            this.flows.set(flow.flow_id, flow);
          }
        } catch (error) {
          console.error(`Failed to load flow from ${file}:`, error);
        }
      }
    } catch (error) {
      // Directory doesn't exist yet, that's okay
    }
  }
}

// Singleton instance
export const flowStorage = new FlowStorage();
