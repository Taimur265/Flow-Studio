/**
 * SiteFlow - Main Entry Point
 * Intelligent workflow & website-builder orchestration agent
 */

import dotenv from 'dotenv';
import app from './api/server.js';
import { siteFlowAgent } from './agent/siteflow-agent.js';

// Load environment variables
dotenv.config();

const PORT = process.env.PORT || 3000;

async function main() {
  console.log('🚀 Starting SiteFlow...');

  // Initialize agent
  await siteFlowAgent.initialize();

  // Start server
  app.listen(PORT, () => {
    console.log(`✅ SiteFlow server running on http://localhost:${PORT}`);
    console.log(`📊 Health check: http://localhost:${PORT}/health`);
    console.log(`📚 API Base: http://localhost:${PORT}/api`);
    console.log('');
    console.log('Available endpoints:');
    console.log('  GET  /health                          - Health check');
    console.log('  GET  /api/connectors                  - List connectors');
    console.log('  GET  /api/flows                       - List flows');
    console.log('  POST /api/flows                       - Create/update flow');
    console.log('  POST /api/flows/validate              - Validate flow');
    console.log('  POST /api/flows/:id/execute           - Execute flow');
    console.log('  GET  /api/executions/:id              - Get execution status');
    console.log('  POST /api/connectors/:name/credentials - Store credentials');
    console.log('');
    console.log('🎯 SiteFlow is ready to orchestrate your workflows!');
  });
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down gracefully...');
  process.exit(0);
});

main().catch((error) => {
  console.error('❌ Failed to start SiteFlow:', error);
  process.exit(1);
});
