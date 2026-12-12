package com.workplacemobbing.backend.manualanalysis

import com.workplacemobbing.backend.model.RiskScore
import org.springframework.jdbc.core.RowMapper
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.jdbc.support.GeneratedKeyHolder
import org.springframework.stereotype.Repository
import tools.jackson.core.type.TypeReference
import tools.jackson.databind.json.JsonMapper
import java.time.LocalDate
import java.time.LocalDateTime

@Repository
class ManualAnalysisRepository(private val jdbc: NamedParameterJdbcTemplate, private val json: JsonMapper) {
    private val featureType = object : TypeReference<Map<String, Double>>() {}
    private val toAnalysis = RowMapper { row, _ ->
        ManualAnalysisResponse(
            row.getInt("assessment_id"),
            row.getInt("employee_id"),
            row.getObject("period_month", LocalDate::class.java),
            json.readValue(row.getString("input_summary"), ManualSummary::class.java),
            json.readValue(row.getString("features"), featureType),
            row.getBigDecimal("risk_score"),
            row.getString("risk_level"),
            row.getObject("created_at", LocalDateTime::class.java),
            row.getObject("updated_at", LocalDateTime::class.java),
        )
    }

    fun find(id: Int): ManualAnalysisResponse? = jdbc.query(
        "SELECT * FROM manual_risk_assessments WHERE assessment_id = :id", mapOf("id" to id), toAnalysis,
    ).singleOrNull()

    fun list(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int): List<ManualAnalysisResponse> = jdbc.query(
        """
        SELECT * FROM manual_risk_assessments
        WHERE (:employeeId IS NULL OR employee_id = :employeeId) AND (:month IS NULL OR period_month = :month)
        ORDER BY period_month DESC, assessment_id DESC LIMIT :limit OFFSET :offset
        """.trimIndent(),
        mapOf("employeeId" to employeeId, "month" to month, "limit" to limit, "offset" to offset),
        toAnalysis,
    )

    fun insert(request: ManualAnalysisRequest, features: Map<String, Double>, score: RiskScore?): Int {
        val key = GeneratedKeyHolder()
        jdbc.update(
            """
            INSERT INTO manual_risk_assessments (employee_id, period_month, input_summary, features, risk_score, risk_level)
            VALUES (:employeeId, :month, :summary, :features, :score, :level)
            """.trimIndent(),
            MapSqlParameterSource(values(request, features, score)),
            key,
            arrayOf("assessment_id"),
        )
        return checkNotNull(key.key).toInt()
    }

    fun update(id: Int, request: ManualAnalysisRequest, features: Map<String, Double>, score: RiskScore?) {
        jdbc.update(
            """
            UPDATE manual_risk_assessments
            SET employee_id = :employeeId, period_month = :month, input_summary = :summary,
                features = :features, risk_score = :score, risk_level = :level, updated_at = CURRENT_TIMESTAMP
            WHERE assessment_id = :id
            """.trimIndent(),
            values(request, features, score) + ("id" to id),
        )
    }

    fun delete(id: Int): Boolean = jdbc.update(
        "DELETE FROM manual_risk_assessments WHERE assessment_id = :id", mapOf("id" to id),
    ) == 1

    private fun values(request: ManualAnalysisRequest, features: Map<String, Double>, score: RiskScore?) = mapOf(
        "employeeId" to request.employeeId,
        "month" to request.periodMonth,
        "summary" to json.writeValueAsString(request.summary),
        "features" to json.writeValueAsString(features),
        "score" to score?.score,
        "level" to score?.level,
    )
}
