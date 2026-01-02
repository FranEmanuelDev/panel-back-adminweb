const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../config/auth');

// El manager se inyecta desde el archivo principal
let projectsManager;

const initRouter = (manager) => {
  projectsManager = manager;
  return router;
};

// GET /api/projects
router.get('/', async (req, res) => {
  try {
    const projects = await projectsManager.listProjects();
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects
router.post('/', async (req, res) => {
  try {
    const { name, description } = req.body;
    const result = await projectsManager.createProject(name, description);
    res.json(result);
  } catch (error) {
    const status = error.message.includes('already exists') ? 400 : 500;
    res.status(status).json({ error: error.message });
  }
});

// GET /api/projects/:name
router.get('/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const project = await projectsManager.getProject(name);
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:name/deploy
router.post('/:name/deploy', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.deployProject(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stdout: error.stdout,
      stderr: error.stderr
    });
  }
});

// POST /api/projects/:name/stop
router.post('/:name/stop', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.stopProject(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:name/docker-compose
router.post('/:name/docker-compose', authenticateToken, async (req, res) => {
  try {
    const { name } = req.params;
    const { backendConfig, backendEnv } = req.body;
    
    const result = await projectsManager.generateDockerComposeFile(name, backendConfig, backendEnv);
    res.json(result);
  } catch (error) {
    const status = error.message.includes('no encontrado') ? 404 : 
                   error.message.includes('requerida') ? 400 : 500;
    res.status(status).json({ error: error.message });
  }
});

// ============================================
// REDES DE PROYECTOS
// ============================================

// POST /api/projects/:name/network/create
router.post('/:name/network/create', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.createNetwork(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// GET /api/projects/:name/network/status
router.get('/:name/network/status', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.getNetworkStatus(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/projects/:name/network
router.delete('/:name/network', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.deleteNetwork(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/projects/:name/network/connect-nginx
router.post('/:name/network/connect-nginx', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.connectNginx(name);
    res.json(result);
  } catch (error) {
    const status = error.message.includes('no existe') ? 404 : 500;
    res.status(status).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/projects/:name/network/disconnect-nginx
router.post('/:name/network/disconnect-nginx', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await projectsManager.disconnectNginx(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

module.exports = initRouter;
