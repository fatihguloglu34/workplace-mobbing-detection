package com.workplacemobbing.backend.model

import org.springframework.beans.factory.annotation.Value
import org.springframework.http.MediaType
import org.springframework.http.client.JdkClientHttpRequestFactory
import org.springframework.stereotype.Service
import org.springframework.web.client.RestClient
import org.springframework.web.client.RestClientException
import tools.jackson.databind.json.JsonMapper
import java.math.BigDecimal
import java.math.RoundingMode.HALF_UP
import java.net.http.HttpClient
import java.time.Duration

data class RiskScore(val score: BigDecimal, val level: String)

@Service
class ModelService(private val json: JsonMapper, @Value("\${model.base-url}") baseUrl: String) {
    private data class ModelPrediction(val probability: Double, val threshold: Double)

    private val client = RestClient.builder().baseUrl(baseUrl).requestFactory(
        JdkClientHttpRequestFactory(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build())
            .apply { setReadTimeout(Duration.ofSeconds(5)) },
    ).build()

    fun score(features: Map<String, Double>): RiskScore? = try {
        val payload = json.writeValueAsBytes(features)
        val response = client.post().uri("/predict").contentType(MediaType.APPLICATION_JSON)
            .contentLength(payload.size.toLong()).body(payload).retrieve().body(String::class.java)
        response?.let { json.readValue(it, ModelPrediction::class.java) }
            ?.takeIf { it.probability in 0.0..1.0 && it.threshold in 0.0..1.0 }
            ?.let { prediction ->
                RiskScore(
                    BigDecimal.valueOf(prediction.probability).movePointRight(2).setScale(2, HALF_UP),
                    if (prediction.probability >= prediction.threshold) "high" else "low",
                )
            }
    } catch (_: RestClientException) {
        null
    } catch (_: tools.jackson.core.JacksonException) {
        null
    }

    fun isHealthy(): Boolean = try {
        client.get().uri("/health").retrieve().toBodilessEntity().statusCode.is2xxSuccessful
    } catch (_: RestClientException) {
        false
    }
}
