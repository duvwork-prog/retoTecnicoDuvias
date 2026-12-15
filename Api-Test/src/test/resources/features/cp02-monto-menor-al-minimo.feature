Feature: CP-02 - Rechazo de monto menor al minimo
  Como cliente, no debo poder transferir menos de 1000 pesos.

  Scenario: Cliente02 intenta transferir 999 pesos
    Given url baseUrl
    And path 'auth/login'
    And request { usuario: 'cliente02', clave: '#(password)' }
    When method post
    Then status 200
    And match response.token == '#? _.length > 0'
    * def token = response.token

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaAntes = karate.filter(response.cuentas, function(c) { return c.numero == '45100200011' })[0]
    * assert cuentaAntes != null
    * def saldoAntes = cuentaAntes.saldo
    * def cupoAntes = response.cupo_diario

    Given url baseUrl
    And path 'transferencias'
    And header Authorization = 'Bearer ' + token
    And request { cuenta_origen: '45100200011', destino_id: 21, monto: 999, concepto: 'Pago arriendo' }
    When method post
    Then status 400
    And match response == { codigo: '#? _.length > 0', mensaje: '#? _.length > 0' }

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaDespues = karate.filter(response.cuentas, function(c) { return c.numero == '45100200011' })[0]
    * match cuentaDespues.saldo == saldoAntes
    * match response.cupo_diario.usado == cupoAntes.usado
    * match response.cupo_diario.disponible == cupoAntes.disponible