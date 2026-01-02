const authRoutes = require('./auth');
const projectsRoutes = require('./projects');
const nginxRoutes = require('./nginx');
const dockerRoutes = require('./docker');
const imagesRoutes = require('./images');
const networksRoutes = require('./networks');
const gitRoutes = require('./git');

module.exports = {
  authRoutes,
  projectsRoutes,
  nginxRoutes,
  dockerRoutes,
  imagesRoutes,
  networksRoutes,
  gitRoutes
};