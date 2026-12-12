package com.workplacemobbing.backend.manualanalysis

import java.math.BigDecimal
import java.time.LocalDate
import java.time.LocalDateTime

data class ManualAnalysisResponse(
    val assessmentId: Int,
    val employeeId: Int,
    val periodMonth: LocalDate,
    val summary: ManualSummary,
    val features: Map<String, Double>,
    val riskScore: BigDecimal?,
    val riskLevel: String?,
    val createdAt: LocalDateTime,
    val updatedAt: LocalDateTime,
) {
    val source get() = "manual"
    val status get() = if (riskScore == null) "analysis_failed" else "scored"
}
