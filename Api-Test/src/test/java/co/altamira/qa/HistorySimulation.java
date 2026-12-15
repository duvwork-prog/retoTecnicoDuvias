package co.altamira.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.gatling.javaapi.core.ScenarioBuilder;
import io.gatling.javaapi.http.HttpProtocolBuilder;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;

import static io.gatling.javaapi.core.CoreDsl.atOnceUsers;
import static io.gatling.javaapi.core.CoreDsl.exec;
import static io.gatling.javaapi.core.CoreDsl.global;
import static io.gatling.javaapi.core.CoreDsl.scenario;
import static io.gatling.javaapi.http.HttpDsl.http;
import static io.gatling.javaapi.http.HttpDsl.status;

public class HistorySimulation extends io.gatling.javaapi.core.Simulation {

    private static final int CONCURRENT_USERS = 20;
    private static final int HISTORY_WINDOW_SECONDS = 60;
    private static final String API_BASE_URL = withoutTrailingSlash(
            System.getenv().getOrDefault("BANK_BASE_URL", "http://localhost:8095/api"));
    private static final String USERNAME = System.getenv().getOrDefault("BANK_PERF_USER", "comercial01");

    public HistorySimulation() {
        String token = loginAndReportHistorySize();
        HttpProtocolBuilder protocol = http.baseUrl(API_BASE_URL)
                .acceptHeader("application/json");

        ScenarioBuilder historyScenario = scenario("History API: 20 concurrent users")
                .during(Duration.ofSeconds(HISTORY_WINDOW_SECONDS)).on(
                        exec(http("GET transfer history")
                                .get("/transferencias?pagina=1&tamano=50")
                                .header("Authorization", "Bearer " + token)
                                .check(status().is(200)))
                                .pause(Duration.ofSeconds(1)));

        setUp(historyScenario.injectOpen(atOnceUsers(CONCURRENT_USERS)))
                .protocols(protocol)
                .assertions(
                        global().responseTime().percentile(95).lt(800),
                        global().failedRequests().percent().lt(1.0));
    }

    private static String loginAndReportHistorySize() {
        String password = System.getenv("BANK_PASSWORD");
        if (password == null || password.isBlank()) {
            throw new IllegalStateException("Defina BANK_PASSWORD antes de ejecutar Gatling.");
        }

        ObjectMapper mapper = new ObjectMapper();
        HttpClient client = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .build();

        try {
            String body = mapper.writeValueAsString(Map.of("usuario", USERNAME, "clave", password));
            HttpRequest loginRequest = HttpRequest.newBuilder(URI.create(API_BASE_URL + "/auth/login"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body))
                    .build();
            HttpResponse<String> loginResponse = client.send(loginRequest, HttpResponse.BodyHandlers.ofString());
            if (loginResponse.statusCode() != 200) {
                throw new IllegalStateException("Login de rendimiento fallo con HTTP " + loginResponse.statusCode());
            }

            String token = mapper.readTree(loginResponse.body()).path("token").asText();
            if (token.isBlank()) {
                throw new IllegalStateException("La respuesta de login no contiene token.");
            }

            HttpRequest historyRequest = HttpRequest.newBuilder(
                            URI.create(API_BASE_URL + "/transferencias?pagina=1&tamano=1"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + token)
                    .GET()
                    .build();
            HttpResponse<String> historyResponse = client.send(historyRequest, HttpResponse.BodyHandlers.ofString());
            if (historyResponse.statusCode() != 200) {
                throw new IllegalStateException("Preflight de historial fallo con HTTP "
                        + historyResponse.statusCode());
            }

            JsonNode history = mapper.readTree(historyResponse.body());
            int total = history.path("total").asInt(-1);
            String volumeStatus = total >= 50000 ? "objetivo de volumen cubierto" : "brecha frente a 50000 registros";
            System.out.printf("Gatling preflight: usuario=%s, total_historial=%d, %s%n",
                    USERNAME, total, volumeStatus);
            return token;
        } catch (IOException exception) {
            throw new IllegalStateException("No se pudo completar el preflight de Gatling.", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("El preflight de Gatling fue interrumpido.", exception);
        }
    }

    private static String withoutTrailingSlash(String value) {
        return value.endsWith("/") ? value.substring(0, value.length() - 1) : value;
    }
}