// managers/DockerManager.js
const { executeCommand } = require('../utils/Functions');

class DockerManager {
  constructor(config) {
    this.config = config;
  }

  /**
   * Listar todos los contenedores
   */
  async listContainers() {
    const { stdout } = await executeCommand('docker ps -a --format "{{json .}}"');
    const containers = stdout.trim().split('\n')
      .filter(line => line)
      .map(line => JSON.parse(line));

    return containers;
  }

  /**
   * Obtener logs de un contenedor
   */
  async getContainerLogs(id, lines = 100) {
    const { stdout } = await executeCommand(`docker logs --tail ${lines} ${id}`);

    return { logs: stdout };
  }

  /**
   * Iniciar contenedor
   */
  async startContainer(id) {
    const { stdout, stderr } = await executeCommand(`docker start ${id}`);

    return {
      success: true,
      message: 'Contenedor iniciado',
      output: stdout,
      containerId: id
    };
  }

  /**
   * Detener contenedor
   */
  async stopContainer(id) {
    const { stdout, stderr } = await executeCommand(`docker stop ${id}`);

    return {
      success: true,
      message: 'Contenedor detenido',
      output: stdout,
      containerId: id
    };
  }

  /**
   * Reiniciar contenedor
   */
  async restartContainer(id) {
    const { stdout, stderr } = await executeCommand(`docker restart ${id}`);

    return {
      success: true,
      message: 'Contenedor reiniciado',
      output: stdout,
      containerId: id
    };
  }

  /**
   * Eliminar contenedor
   */
  async deleteContainer(id, force = false) {
    const forceFlag = force ? '-f' : '';
    const { stdout, stderr } = await executeCommand(`docker rm ${forceFlag} ${id}`);

    return {
      success: true,
      message: 'Contenedor eliminado',
      output: stdout,
      containerId: id
    };
  }

  /**
   * Inspeccionar contenedor
   */
  async inspectContainer(id) {
    const { stdout } = await executeCommand(`docker inspect ${id}`);
    const containerInfo = JSON.parse(stdout)[0];

    return containerInfo;
  }

  /**
   * Obtener estadísticas de un contenedor
   */
  async getContainerStats(id) {
    const { stdout } = await executeCommand(`docker stats ${id} --no-stream --format "{{json .}}"`);
    const stats = JSON.parse(stdout);

    return stats;
  }

  /**
   * Ejecutar comando en contenedor
   */
  async execInContainer(id, command) {
    const { stdout, stderr } = await executeCommand(`docker exec ${id} ${command}`);

    return {
      success: true,
      output: stdout,
      errors: stderr
    };
  }

  /**
   * Listar archivos en contenedor
   */
  async listFilesInContainer(id, containerPath = '/app') {
    const { stdout } = await executeCommand(`docker exec ${id} ls -lA ${containerPath}`);

    const lines = stdout.trim().split('\n');
    const files = [];

    for (const line of lines.slice(1)) {
      const parts = line.split(/\s+/);
      if (parts.length < 9) continue;

      const permissions = parts[0];
      const isDirectory = permissions.startsWith('d');
      const size = parts[4];
      const name = parts.slice(8).join(' ');

      if (name === '.' || name === '..') continue;

      files.push({
        name,
        isDirectory,
        size: isDirectory ? null : size,
        permissions
      });
    }

    return {
      files,
      currentPath: containerPath
    };
  }

  /**
   * Leer contenido de archivo en contenedor
   */
  async readFileInContainer(id, filePath) {
    try {
      const { stdout } = await executeCommand(`docker exec ${id} cat ${filePath}`);

      return {
        content: stdout,
        path: filePath
      };
    } catch (error) {
      return {
        error: error.message,
        content: 'No se pudo leer el archivo'
      };
    }
  }

  /**
   * Buscar archivos en contenedor
   */
  async searchFilesInContainer(id, query, searchPath = '/app') {
    const { stdout } = await executeCommand(
      `docker exec ${id} find ${searchPath} -name "*${query}*" -type f | head -50`
    );

    const files = stdout.trim().split('\n').filter(f => f);

    return { files };
  }
}

module.exports = DockerManager;