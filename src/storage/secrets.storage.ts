/**
 * Secrets Storage & Vault
 * Secure storage for API keys and credentials
 */

import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

interface SecretMetadata {
  connector_name: string;
  created_at: string;
  updated_at?: string;
  scopes?: string[];
}

interface StoredSecret {
  encrypted_value: string;
  iv: string;
  metadata: SecretMetadata;
}

export class SecretsStorage {
  private secrets: Map<string, StoredSecret> = new Map();
  private storagePath: string;
  private encryptionKey: Buffer;

  constructor(storagePath: string = './data/secrets', encryptionKey?: string) {
    this.storagePath = storagePath;

    // Use provided key or generate one (in production, always use env var)
    const key = encryptionKey || process.env.VAULT_ENCRYPTION_KEY || this.generateKey();
    this.encryptionKey = Buffer.from(key, 'hex');
  }

  async initialize(): Promise<void> {
    try {
      await fs.mkdir(this.storagePath, { recursive: true });
      await this.loadSecrets();
    } catch (error) {
      console.error('Failed to initialize secrets storage:', error);
    }
  }

  async storeSecret(
    key: string,
    value: any,
    metadata: SecretMetadata
  ): Promise<void> {
    const { encrypted, iv } = this.encrypt(JSON.stringify(value));

    const storedSecret: StoredSecret = {
      encrypted_value: encrypted,
      iv: iv,
      metadata: {
        ...metadata,
        created_at: metadata.created_at || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };

    this.secrets.set(key, storedSecret);
    await this.persistSecrets();
  }

  async getSecret(key: string): Promise<any | null> {
    const stored = this.secrets.get(key);
    if (!stored) {
      return null;
    }

    const decrypted = this.decrypt(stored.encrypted_value, stored.iv);
    return JSON.parse(decrypted);
  }

  async getSecretMetadata(key: string): Promise<SecretMetadata | null> {
    const stored = this.secrets.get(key);
    return stored ? stored.metadata : null;
  }

  async deleteSecret(key: string): Promise<boolean> {
    const deleted = this.secrets.delete(key);
    if (deleted) {
      await this.persistSecrets();
    }
    return deleted;
  }

  async listSecretKeys(): Promise<Array<{ key: string; metadata: SecretMetadata }>> {
    return Array.from(this.secrets.entries()).map(([key, stored]) => ({
      key,
      metadata: stored.metadata,
    }));
  }

  getSecretReference(connectorName: string): string {
    return `vault://${connectorName}_credentials`;
  }

  private encrypt(text: string): { encrypted: string; iv: string } {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-cbc', this.encryptionKey, iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return { encrypted, iv: iv.toString('hex') };
  }

  private decrypt(encrypted: string, ivHex: string): string {
    const iv = Buffer.from(ivHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-cbc', this.encryptionKey, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  }

  private async persistSecrets(): Promise<void> {
    const data = Array.from(this.secrets.entries()).map(([key, value]) => ({
      key,
      ...value,
    }));

    const filePath = path.join(this.storagePath, 'secrets.json');
    await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  private async loadSecrets(): Promise<void> {
    try {
      const filePath = path.join(this.storagePath, 'secrets.json');
      const content = await fs.readFile(filePath, 'utf-8');
      const data = JSON.parse(content);

      for (const item of data) {
        this.secrets.set(item.key, {
          encrypted_value: item.encrypted_value,
          iv: item.iv,
          metadata: item.metadata,
        });
      }
    } catch (error) {
      // File doesn't exist yet, that's okay
    }
  }

  private generateKey(): string {
    // Generate a random 32-byte key for AES-256
    return crypto.randomBytes(32).toString('hex');
  }
}

// Singleton instance
export const secretsStorage = new SecretsStorage();
