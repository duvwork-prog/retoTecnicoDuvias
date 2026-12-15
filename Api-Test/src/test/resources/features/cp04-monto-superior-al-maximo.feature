Feature: CP-04 - Rechazo de monto superior al maximo
  Como cliente, no debo poder transferir mas de 20000000 pesos.

  Scenario: Cliente04 intenta transferir 20000001 pesos
    Given url baseUrl
    And path 'auth/login'
    And request { usuario: 'cliente04', clave: '#(password)' }
    When method post
    Then status 200
    And match response.token == '#? _.length > 0'
    * def token = response.token

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaAntes = karate.filter(response.cuentas, function(c) { return c.numero == '45100400011' })[0]
    * assert cuentaAntes != null
    * def saldoAntes = cuentaAntes.saldo
    * def cupoAntes = response.cupo_diario

    Given url baseUrl
    And path 'transferencias'
    And header Authorization = 'Bearer ' + token
    And request { cuenta_origen: '45100400011', destino_id: 41, monto: 20000001, concepto: 'Pago proveedor' }
    When method post
    Then status 400
    And match response == { codigo: '#? _.length > 0', mensaje: '#? _.length > 0' }

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaDespues = karate.filter(response.cuentas, function(c) { return c.numero == '45100400011' })[0]
    * match cuentaDespues.saldo == saldoAntes
    * match response.cupo_diario.usado == cupoAntes.usado
    * match response.cupo_diario.disponible == cupoAntes.disponible