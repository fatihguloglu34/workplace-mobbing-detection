package com.workplacemobbing.backend.risk

import com.workplacemobbing.backend.withLocalDates
import org.springframework.core.io.ClassPathResource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.stereotype.Repository
import java.math.BigDecimal
import java.time.LocalDate

data class EmployeeMonth(val employeeId: Int, val month: LocalDate) {
    fun parameters() = mapOf("employeeId" to employeeId, "month" to month)
}

@Repository
class RiskRepository(private val jdbc: NamedParameterJdbcTemplate) {
    private val featureSql = ClassPathResource("employee-month-features.sql").getContentAsString(Charsets.UTF_8)
    private val monthIndexSql = ClassPathResource("employee-month-index.sql").getContentAsString(Charsets.UTF_8)

    fun features(key: EmployeeMonth): Map<String, Double>? = jdbc.queryForList(featureSql, key.parameters())
        .singleOrNull()?.mapValues { (_, value) -> (value as Number).toDouble() }

    fun months(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int): List<Map<String, Any?>> = jdbc.queryForList(
        monthIndexSql, mapOf("employeeId" to employeeId, "month" to month, "limit" to limit, "offset" to offset),
    ).map { it.withLocalDates() }

    fun employeeExists(employeeId: Int) = jdbc.queryForObject(
        "SELECT COUNT(*) FROM employees WHERE employee_id = :id", mapOf("id" to employeeId), Long::class.java,
    ) == 1L

    fun list(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int): List<Map<String, Any?>> = jdbc.queryForList(
        """
        SELECT assessment_id, employee_id, period_month, risk_score, risk_level, created_at
        FROM risk_assessments
        WHERE (:employeeId IS NULL OR employee_id = :employeeId) AND (:month IS NULL OR period_month = :month)
        ORDER BY period_month DESC, employee_id LIMIT :limit OFFSET :offset
        """.trimIndent(),
        mapOf("employeeId" to employeeId, "month" to month, "limit" to limit, "offset" to offset),
    ).map { it.withLocalDates() }

    fun invalidate(key: EmployeeMonth) {
        jdbc.update("DELETE FROM risk_assessments WHERE employee_id = :employeeId AND period_month = :month", key.parameters())
    }

    fun save(key: EmployeeMonth, score: BigDecimal, level: String) {
        jdbc.update(
            """
            INSERT INTO risk_assessments (employee_id, period_month, risk_score, risk_level)
            VALUES (:employeeId, :month, :score, :level)
            ON DUPLICATE KEY UPDATE risk_score = :score, risk_level = :level, llm_report = NULL,
                                    created_at = CURRENT_TIMESTAMP
            """.trimIndent(),
            key.parameters() + mapOf("score" to score, "level" to level),
        )
    }

    fun isHealthy() = jdbc.queryForObject("SELECT 1", emptyMap<String, Any>(), Int::class.java) == 1
}
