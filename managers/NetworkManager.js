// managers/NetworkManager.js
const { executeCommand } = require('../utils/functions');

class NetworkManager {
  constructor(config) {
    this.config = config;
  }

  /**
   * Listar todas las redes
   */
  async listNetworks() {
    const { stdout } = await executeCommand('docker network ls --format "{{.Name}}\t{{.Driver}}\t{{.Scope}}"');

    const networks = stdout.trim().split('\n').map(line => {
      const [name, driver, scope] = line.split('\t');
      return { name, driver, scope };
    });

    return networks;
  }

  /**
   * Crear red
   */
  async createNetwork(networkName) {
    if (!networkName) {
      throw new Error('networkName es requerido');
    }

    // Verificar si la red ya existe
    const { stdout: existingNetworks } = await executeCommand('docker network ls --format "{{.Name}}"');

    if (existingNetworks.split('\n').includes(networkName)) {
      throw new Error(`La red ${networkName} ya existe`);
    }

    // Crear la red
    const { stdout, stderr } = await executeCommand(`docker network create ${networkName}`);

    return {
      success: true,
      message: `Red ${networkName} creada exitosamente`,
      networkId: stdout.trim(),
      output: stdout
    };
  }

  /**
   * Verificar si una red existe
   */
  async networkExists(name) {
    const { stdout } = await executeCommand('docker network ls --format "{{.Name}}"');

    const exists = stdout.split('\n').includes(name);

    return { exists, networkName: name };
  }

  /**
   * Eliminar red
   */
  async deleteNetwork(name) {
    // Verificar que no sea una red del sistema
    const systemNetworks = ['bridge', 'host', 'none'];
    if (systemNetworks.includes(name)) {
      throw new Error(`No se puede eliminar la red del sistema: ${name}`);
    }

    const { stdout, stderr } = await executeCommand(`docker network rm ${name}`);

    return {
      success: true,
      message: `Red ${name} eliminada exitosamente`,
      output: stdout
    };
  }

  /**
   * Inspeccionar red
   */
  async inspectNetwork(name) {
    const { stdout } = await executeCommand(`docker network inspect ${name}`);
    const networkInfo = JSON.parse(stdout)[0];

    return networkInfo;
  }

  /**
   * Conectar contenedor a red
   */
  async connectContainer(networkName, containerName) {
    const { stdout } = await executeCommand(`docker network connect ${networkName} ${containerName}`);

    return {
      success: true,
      message: `${containerName} conectado a ${networkName}`,
      output: stdout
    };
  }

  /**
   * Desconectar contenedor de red
   */
  async disconnectContainer(networkName, containerName) {
    const { stdout } = await executeCommand(`docker network disconnect ${networkName} ${containerName}`);

    return {
      success: true,
      message: `${containerName} desconectado de ${networkName}`,
      output: stdout
    };
  }

  /**
   * Limpiar redes no usadas
   */
  async pruneNetworks() {
    const { stdout, stderr } = await executeCommand('docker network prune -f');

    return {
      success: true,
      message: 'Redes no usadas eliminadas',
      output: stdout
    };
  }
}

module.exports = NetworkManager;