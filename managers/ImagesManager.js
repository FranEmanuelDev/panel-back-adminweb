// managers/ImagesManager.js
const { executeCommand } = require('../utils/Functions');

class ImagesManager {
  constructor(config) {
    this.config = config;
  }

  /**
   * Listar todas las imágenes
   */
  async listImages() {
    const { stdout } = await executeCommand('docker images --format "{{json .}}"');
    const images = stdout.trim().split('\n')
      .filter(line => line)
      .map(line => JSON.parse(line));

    return images;
  }

  /**
   * Eliminar imagen
   */
  async deleteImage(id, force = false) {
    const forceFlag = force ? '-f' : '';
    const { stdout, stderr } = await executeCommand(`docker rmi ${forceFlag} ${id}`);

    return {
      success: true,
      message: 'Imagen eliminada',
      output: stdout,
      imageId: id
    };
  }

  /**
   * Limpiar imágenes no usadas
   */
  async pruneImages() {
    const { stdout, stderr } = await executeCommand('docker image prune -f');

    return {
      success: true,
      message: 'Imágenes no usadas eliminadas',
      output: stdout
    };
  }

  /**
   * Inspeccionar imagen
   */
  async inspectImage(id) {
    const { stdout } = await executeCommand(`docker inspect ${id}`);
    const imageInfo = JSON.parse(stdout)[0];

    return imageInfo;
  }

  /**
   * Obtener historial de imagen
   */
  async getImageHistory(id) {
    const { stdout } = await executeCommand(`docker history ${id} --format "{{json .}}"`);
    const history = stdout.trim().split('\n')
      .filter(line => line)
      .map(line => JSON.parse(line));

    return history;
  }

  /**
   * Etiquetar imagen
   */
  async tagImage(sourceId, targetTag) {
    const { stdout, stderr } = await executeCommand(`docker tag ${sourceId} ${targetTag}`);

    return {
      success: true,
      message: 'Imagen etiquetada',
      output: stdout
    };
  }

  /**
   * Pull de imagen
   */
  async pullImage(imageName) {
    const { stdout, stderr } = await executeCommand(
      `docker pull ${imageName}`,
      { maxBuffer: 1024 * 1024 * 10 }
    );

    return {
      success: true,
      message: 'Imagen descargada',
      output: stdout
    };
  }

  /**
   * Build de imagen
   */
  async buildImage(dockerfilePath, tag, context = '.') {
    const { stdout, stderr } = await executeCommand(
      `docker build -t ${tag} -f ${dockerfilePath} ${context}`,
      { maxBuffer: 1024 * 1024 * 10 }
    );

    return {
      success: true,
      message: 'Imagen construida',
      output: stdout,
      tag: tag
    };
  }
}

module.exports = ImagesManager;