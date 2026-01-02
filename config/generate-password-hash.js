// backend/generate-password-hash.js
// Script para generar hash de contraseña con bcrypt
// Ejecutar: node generate-password-hash.js

const bcrypt = require('bcrypt');

const password = 'RiverPlate1986';
const saltRounds = 10;

bcrypt.hash(password, saltRounds, (err, hash) => {
  if (err) {
    console.error('Error generando hash:', err);
    return;
  }
  
  console.log('========================================');
  console.log('Hash generado exitosamente');
  console.log('========================================');
  console.log('Contraseña:', password);
  console.log('Hash:', hash);
  console.log('========================================');
  console.log('Copiar este hash a auth.js en USERS.carbonosoftdev.passwordHash');
  console.log('========================================');
});