package com.workplacemobbing.backend.risk

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import org.springframework.web.server.ResponseStatusException
import java.time.LocalDate

@RestController
class RiskController(private val service: RiskService) {
    @GetMapping("/api/employee-months")
    fun months(
        @RequestParam("employee_id", required = false) employeeId: Int?,
        @RequestParam("period_month", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) month: LocalDate?,
        @RequestParam(defaultValue = "100") limit: Int,
        @RequestParam(defaultValue = "0") offset: Int,
    ): List<Map<String, Any?>> {
        validatePage(limit, offset)
        return service.months(employeeId, month?.let(::monthStart), limit, offset)
    }

    @GetMapping("/api/employee-months/{employeeId}/{month}")
    fun summary(
        @PathVariable employeeId: Int,
        @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) month: LocalDate,
    ) = service.summary(EmployeeMonth(employeeId, monthStart(month)))

    @GetMapping("/api/risk-assessments")
    fun list(
        @RequestParam("employee_id", required = false) employeeId: Int?,
        @RequestParam("period_month", required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) month: LocalDate?,
        @RequestParam(defaultValue = "100") limit: Int,
        @RequestParam(defaultValue = "0") offset: Int,
    ): List<Map<String, Any?>> {
        validatePage(limit, offset)
        return service.list(employeeId, month?.let(::monthStart), limit, offset)
    }

    @PostMapping("/api/risk-assessments/{employeeId}/{month}")
    fun retry(
        @PathVariable employeeId: Int,
        @PathVariable @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) month: LocalDate,
    ): ResponseEntity<AnalysisResult> {
        val result = service.retry(EmployeeMonth(employeeId, monthStart(month)))
        return when (result.status) {
            "analysis_failed" -> ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(result)
            "no_features" -> ResponseEntity.unprocessableContent().body(result)
            else -> ResponseEntity.ok(result)
        }
    }

    @GetMapping("/api/health")
    fun health(): ResponseEntity<Map<String, Boolean>> {
        val health = service.health()
        return ResponseEntity.status(if (health.values.all { it }) HttpStatus.OK else HttpStatus.SERVICE_UNAVAILABLE)
            .body(health)
    }

    private fun monthStart(value: LocalDate): LocalDate {
        if (value.dayOfMonth != 1) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Use the first day of the month")
        return value
    }

    private fun validatePage(limit: Int, offset: Int) {
        if (limit !in 1..500 || offset < 0) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid limit or offset")
    }
}
