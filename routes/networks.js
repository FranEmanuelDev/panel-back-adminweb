const express = require('express');
const router = express.Router();

let networkManager;

const initRouter = (manager) => {
  networkManager = manager;
  return router;
};

// GET /api/networks
router.get('/', async (req, res) => {
  try {
    const networks = await networkManager.listNetworks();
    res.json(networks);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/networks/create
router.post('/create', async (req, res) => {
  try {
    const { networkName } = req.body;
    const result = await networkManager.createNetwork(networkName);
    res.json(result);
  } catch (error) {
    const status = error.message.includes('ya existe') ? 400 : 500;
    res.status(status).json({
      error: error.message,
      exists: error.message.includes('ya existe')
    });
  }
});

// GET /api/networks/:name/exists
router.get('/:name/exists', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await networkManager.networkExists(name);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/networks/:name
router.delete('/:name', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await networkManager.deleteNetwork(name);
    res.json(result);
  } catch (error) {
    const status = error.message.includes('sistema') ? 400 : 500;
    res.status(status).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

module.exports = initRouter;
