// routes/git.js
const express = require('express');
const router = express.Router();

let gitManager;

const initRouter = (manager) => {
  gitManager = manager;
  return router;
};

// GET /api/projects/:name/git/config
// Obtener configuración Git del proyecto
router.get('/:name/git/config', async (req, res) => {
    console.log("entro");
  try {
    const { name } = req.params;
    const config = await gitManager.getConfig(name);
    res.json(config);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:name/git/config
// Guardar configuración Git del proyecto
router.post('/:name/git/config', async (req, res) => {
  try {
    const { name } = req.params;
    const { repositories, credentials } = req.body;
    
    const result = await gitManager.saveConfig(name, { repositories, credentials });
    res.json(result);
  } catch (error) {
    const status = error.message.includes('no encontrado') ? 404 : 500;
    res.status(status).json({ error: error.message });
  }
});

// GET /api/projects/:name/git/status
// Obtener estado de todos los repositorios
router.get('/:name/git/status', async (req, res) => {
  try {
    const { name } = req.params;
    const status = await gitManager.getStatus(name);
    res.json(status);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:name/git/clone
// Clonar un repositorio
router.post('/:name/git/clone', async (req, res) => {
  console.log("entro clone");
  try {
    const { name } = req.params;
    const { repoName, repoUrl, username, token } = req.body;

    if (!repoName || !repoUrl) {
      return res.status(400).json({ error: 'repoName y repoUrl son requeridos' });
    }

    if (!username || !token) {
      return res.status(400).json({ error: 'username y token son requeridos' });
    }

    const result = await gitManager.clone(name, repoName, repoUrl, username, token);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/projects/:name/git/pull
// Hacer pull de un repositorio
router.post('/:name/git/pull', async (req, res) => {
  try {
    const { name } = req.params;
    const { repoName, username, token } = req.body;

    if (!repoName) {
      return res.status(400).json({ error: 'repoName es requerido' });
    }

    const result = await gitManager.pull(name, repoName, username, token);
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// GET /api/projects/:name/git/log
// Obtener logs de commits
router.get('/:name/git/log', async (req, res) => {
  try {
    const { name } = req.params;
    const { repoName, limit } = req.query;

    if (!repoName) {
      return res.status(400).json({ error: 'repoName es requerido' });
    }

    const result = await gitManager.getLogs(name, repoName, parseInt(limit) || 10);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/projects/:name/git/branches
// Obtener branches de un repositorio
router.get('/:name/git/branches', async (req, res) => {
  try {
    const { name } = req.params;
    const { repoName } = req.query;

    if (!repoName) {
      return res.status(400).json({ error: 'repoName es requerido' });
    }

    const result = await gitManager.getBranches(name, repoName);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:name/git/checkout
// Cambiar de branch
router.post('/:name/git/checkout', async (req, res) => {
  try {
    const { name } = req.params;
    const { repoName, branch } = req.body;

    if (!repoName || !branch) {
      return res.status(400).json({ error: 'repoName y branch son requeridos' });
    }

    const result = await gitManager.checkout(name, repoName, branch);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = initRouter;