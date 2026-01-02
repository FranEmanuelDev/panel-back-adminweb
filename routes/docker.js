const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../config/auth');

let dockerManager;

const initRouter = (manager) => {
  dockerManager = manager;
  return router;
};

// GET /api/docker/containers
router.get('/containers', async (req, res) => {
  try {
    const containers = await dockerManager.listContainers();
    res.json(containers);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/docker/containers/:id/logs
router.get('/containers/:id/logs', async (req, res) => {
  try {
    const { id } = req.params;
    const { lines } = req.query;
    const result = await dockerManager.getContainerLogs(id, lines);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/docker/containers/:id/start
router.post('/containers/:id/start', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dockerManager.startContainer(id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/docker/containers/:id/stop
router.post('/containers/:id/stop', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dockerManager.stopContainer(id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/docker/containers/:id/restart
router.post('/containers/:id/restart', async (req, res) => {
  try {
    const { id } = req.params;
    const result = await dockerManager.restartContainer(id);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// DELETE /api/docker/containers/:id
router.delete('/containers/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { force } = req.query;
    const result = await dockerManager.deleteContainer(id, force === 'true');
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// GET /api/docker/containers/:id/files
router.get('/containers/:id/files', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { path: containerPath } = req.query;
    const result = await dockerManager.listFilesInContainer(id, containerPath);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/docker/containers/:id/file-content
router.get('/containers/:id/file-content', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { path: filePath } = req.query;
    const result = await dockerManager.readFileInContainer(id, filePath);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/docker/containers/:id/search
router.get('/containers/:id/search', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { query, path: searchPath } = req.query;
    const result = await dockerManager.searchFilesInContainer(id, query, searchPath);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = initRouter;