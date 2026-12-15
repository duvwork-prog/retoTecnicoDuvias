Feature: CP-08 - Retencion antifraude para destino reciente
  Como cliente, una transferencia de al menos 10000000 a una cuenta reciente queda retenida.

  Scenario: Transferencia de 10000000 a destino inscrito hace menos de 24 horas
    Given url baseUrl
    And path 'auth/login'
    And request { usuario: 'cliente08', clave: '#(password)' }
    When method post
    Then status 200
    And match response.token == '#? _.length > 0'
    * def token = response.token

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaAntes = karate.filter(response.cuentas, function(c) { return c.numero == '45100800011' })[0]
    * assert cuentaAntes != null
    * assert cuentaAntes.exenta_gmf == true
    * def saldoAntes = cuentaAntes.saldo
    * def cupoAntes = response.cupo_diario
    * assert saldoAntes >= 10000000
    * assert cupoAntes.disponible >= 10000000

    Given url baseUrl
    And path 'transferencias'
    And header Authorization = 'Bearer ' + token
    And request { cuenta_origen: '45100800011', destino_id: 83, monto: 10000000, concepto: 'Pago excepcional' }
    When method post
    Then status 201
    And match response.estado == 'RETENIDA'
    And match response.monto == 10000000
    And match response.gmf == 0
    And match response.saldo_resultante == saldoAntes - 10000000

    Given url baseUrl
    And path 'cuentas'
    And header Authorization = 'Bearer ' + token
    When method get
    Then status 200
    * def cuentaDespues = karate.filter(response.cuentas, function(c) { return c.numero == '45100800011' })[0]
    * match cuentaDespues.saldo == saldoAntes - 10000000
    * match response.cupo_diario.usado == cupoAntes.usado + 10000000
    * match response.cupo_diario.disponible == cupoAntes.disponible - 10000000