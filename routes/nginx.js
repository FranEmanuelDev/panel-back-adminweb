const express = require('express');
const router = express.Router();

let nginxManager;

const initRouter = (manager) => {
  nginxManager = manager;
  return router;
};

// ============================================
// CONFIGURACIONES
// ============================================

// GET /api/nginx/configs
router.get('/configs', async (req, res) => {
  try {
    const configs = await nginxManager.listConfigs();
    res.json(configs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/nginx/configs
router.post('/configs', async (req, res) => {
  try {
    const result = await nginxManager.createConfig(req.body);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/nginx/configs/:name
router.get('/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await nginxManager.getConfig(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/nginx/configs/:name
router.put('/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const { content } = req.body;
    const result = await nginxManager.updateConfig(name, content);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/nginx/configs/:name
router.delete('/configs/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await nginxManager.deleteConfig(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/nginx/reload
router.post('/reload', async (req, res) => {
  try {
    const result = await nginxManager.reload();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// GET /api/nginx/test
router.get('/test', async (req, res) => {
  try {
    const result = await nginxManager.test();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/nginx/next-port
router.get('/next-port', async (req, res) => {
  try {
    const result = await nginxManager.getNextPort();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ============================================
// CONTROL DE NGINX
// ============================================

// GET /api/nginx/status
router.get('/status', async (req, res) => {
  try {
    const result = await nginxManager.getStatus();
    res.json(result);
  } catch (error) {
    res.json({
      running: false,
      status: 'Container not found or error',
      error: error.message
    });
  }
});

// POST /api/nginx/start
router.post('/start', async (req, res) => {
  try {
    const result = await nginxManager.start();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// POST /api/nginx/stop
router.post('/stop', async (req, res) => {
  try {
    const result = await nginxManager.stop();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// POST /api/nginx/restart
router.post('/restart', async (req, res) => {
  try {
    const result = await nginxManager.restart();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// ============================================
// LOGS DE NGINX
// ============================================

// GET /api/nginx/logs/error
router.get('/logs/error', async (req, res) => {
  try {
    const { lines, filter } = req.query;
    const result = await nginxManager.getErrorLogs(lines, filter);
    res.json(result);
  } catch (error) {
    res.status(500).json({ 
      error: error.message,
      logs: 'No se pudieron cargar los logs'
    });
  }
});

// GET /api/nginx/logs/access
router.get('/logs/access', async (req, res) => {
  try {
    const { lines, filter } = req.query;
    const result = await nginxManager.getAccessLogs(lines, filter);
    res.json(result);
  } catch (error) {
    res.status(500).json({ 
      error: error.message,
      logs: 'No se pudieron cargar los logs'
    });
  }
});

// POST /api/nginx/logs/error/clear
router.post('/logs/error/clear', async (req, res) => {
  try {
    const result = await nginxManager.clearErrorLogs();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/nginx/logs/access/clear
router.post('/logs/access/clear', async (req, res) => {
  try {
    const result = await nginxManager.clearAccessLogs();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

module.exports = initRouter;
