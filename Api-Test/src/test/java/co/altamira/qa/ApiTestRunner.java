package co.altamira.qa;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.intuit.karate.Results;
import com.intuit.karate.Runner;
import org.junit.jupiter.api.Test;

class ApiTestRunner {

    @Test
    void apiScenarios() {
        Results results = Runner.path("classpath:features").parallel(4);
        assertEquals(0, results.getFailCount(),
                "Fallaron escenarios Karate; revisa build/karate-reports:\n" + results.getErrorMessages());
    }
}