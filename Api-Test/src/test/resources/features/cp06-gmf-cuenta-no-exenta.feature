Feature: CP-06 - Calculo de GMF para cuenta no exenta
  Como cliente, espero que el GMF de cuatro por mil se debite junto con la transferencia.

  Scenario: Transferencia de 1000000 debita 1004000 de la cuenta corriente
    Given url baseUrl
    And path 'auth/login'
    And request { usuario: 'cliente06', clave: '#(password)' }
    When method post
    Then status 200
    And match response.token == '#? _.length > 0'
    * def token = response.token

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaAntes = karate.filter(response.cuentas, function(c) { return c.numero == '45100600029' })[0]
    * assert cuentaAntes != null
    * assert cuentaAntes.exenta_gmf == false
    * def saldoAntes = cuentaAntes.saldo
    * def cupoAntes = response.cupo_diario
    * assert saldoAntes >= 1004000
    * assert cupoAntes.disponible >= 1000000

    Given url baseUrl
    And path 'transferencias'
    And header Authorization = 'Bearer ' + token
    And request { cuenta_origen: '45100600029', destino_id: 61, monto: 1000000, concepto: 'Pago factura' }
    When method post
    Then status 201
    And match response.estado == 'APROBADA'
    And match response.monto == 1000000
    And match response.gmf == 4000
    And match response.saldo_resultante == saldoAntes - 1004000

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaDespues = karate.filter(response.cuentas, function(c) { return c.numero == '45100600029' })[0]
    * match cuentaDespues.saldo == saldoAntes - 1004000
    * match response.cupo_diario.usado == cupoAntes.usado + 1000000
    * match response.cupo_diario.disponible == cupoAntes.disponible - 1000000