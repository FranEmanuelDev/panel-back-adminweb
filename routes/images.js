const express = require('express');
const router = express.Router();

let imagesManager;

const initRouter = (manager) => {
  imagesManager = manager;
  return router;
};

// GET /api/docker/images
router.get('/', async (req, res) => {
  try {
    const images = await imagesManager.listImages();
    res.json(images);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// DELETE /api/docker/images/:id
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { force } = req.query;
    const result = await imagesManager.deleteImage(id, force === 'true');
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

// POST /api/docker/images/prune
router.post('/prune', async (req, res) => {
  try {
    const result = await imagesManager.pruneImages();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      error: error.message,
      stderr: error.stderr
    });
  }
});

module.exports = initRouter;
