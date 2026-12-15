function fn() {
  var System = Java.type('java.lang.System');
  var baseUrl = System.getenv('BANK_BASE_URL') || 'http://localhost:8095/api';
  var password = System.getenv('BANK_PASSWORD');

  if (!password) {
    throw new Error('Defina BANK_PASSWORD en el entorno antes de ejecutar las pruebas.');
  }

  return {
    baseUrl: baseUrl,
    password: password
  };
}