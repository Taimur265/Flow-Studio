/**
 * Template Engine for Mustache-like variable interpolation
 * Safe templating without arbitrary code execution
 */

import Mustache from 'mustache';

export class TemplateEngine {
  private static instance: TemplateEngine;

  private constructor() {
    // Disable HTML escaping for flexibility
    Mustache.escape = (text) => text;
  }

  static getInstance(): TemplateEngine {
    if (!TemplateEngine.instance) {
      TemplateEngine.instance = new TemplateEngine();
    }
    return TemplateEngine.instance;
  }

  /**
   * Render a template with context data
   * @param template - Template string with {{variable}} syntax
   * @param context - Context object with data
   */
  render(template: string, context: Record<string, any>): string {
    try {
      return Mustache.render(template, context);
    } catch (error: any) {
      throw new Error(`Template rendering failed: ${error.message}`);
    }
  }

  /**
   * Render an object recursively, replacing all template strings
   */
  renderObject(obj: any, context: Record<string, any>): any {
    if (typeof obj === 'string') {
      return this.render(obj, context);
    }

    if (Array.isArray(obj)) {
      return obj.map((item) => this.renderObject(item, context));
    }

    if (obj !== null && typeof obj === 'object') {
      const result: Record<string, any> = {};
      for (const [key, value] of Object.entries(obj)) {
        result[key] = this.renderObject(value, context);
      }
      return result;
    }

    return obj;
  }

  /**
   * Validate that template only uses allowed syntax (no code injection)
   */
  validate(template: string): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Check for potential code injection patterns
    const dangerousPatterns = [
      /\{\{#.*eval/i,
      /\{\{#.*function/i,
      /\{\{#.*constructor/i,
      /<script/i,
      /javascript:/i,
    ];

    for (const pattern of dangerousPatterns) {
      if (pattern.test(template)) {
        errors.push(`Potentially dangerous pattern detected: ${pattern}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }
}

export const templateEngine = TemplateEngine.getInstance();
