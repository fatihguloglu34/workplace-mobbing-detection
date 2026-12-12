package com.workplacemobbing.backend.risk

import com.workplacemobbing.backend.model.ModelService
import com.workplacemobbing.backend.records.RecordType
import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.web.server.ResponseStatusException
import java.math.BigDecimal
import java.time.LocalDate
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

data class AnalysisResult(
    val employeeId: Int,
    val periodMonth: LocalDate,
    val status: String,
    val riskScore: BigDecimal? = null,
    val riskLevel: String? = null,
)

data class EmployeeMonthSummary(
    val employeeId: Int,
    val periodMonth: LocalDate,
    val features: Map<String, Double>,
    val assessment: Map<String, Any?>?,
    val source: String = "operational",
)

@Service
class RiskService(
    private val repository: RiskRepository,
    private val impact: RiskImpactRepository,
    private val model: ModelService,
) {
    private val writeLock = ReentrantLock()
    private val logger = LoggerFactory.getLogger(javaClass)

    // The demo has one backend instance. Writes and recalculation share this lock.
    fun <T> withWriteLock(action: () -> T): T = writeLock.withLock(action)

    fun list(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int) = repository.list(employeeId, month, limit, offset)

    fun months(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int) = repository.months(employeeId, month, limit, offset)

    @Transactional(readOnly = true)
    fun summary(key: EmployeeMonth): EmployeeMonthSummary {
        if (!repository.employeeExists(key.employeeId)) {
            throw ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found")
        }
        val features = repository.features(key)
            ?: throw ResponseStatusException(HttpStatus.NOT_FOUND, "No operational data for this employee and month")
        val assessment = repository.list(key.employeeId, key.month, 1, 0).singleOrNull()
        return EmployeeMonthSummary(key.employeeId, key.month, features, assessment)
    }

    fun retry(key: EmployeeMonth): AnalysisResult = withWriteLock {
        if (!repository.employeeExists(key.employeeId)) {
            throw ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found")
        }
        repository.invalidate(key)
        assess(key)
    }

    fun invalidate(keys: Set<EmployeeMonth>) = keys.forEach(repository::invalidate)

    fun affectedPeriods(type: RecordType, row: Map<String, Any?>): Set<EmployeeMonth> = when (type) {
        RecordType.ATTENDANCE -> setOf(period(row, "employee_id", "work_date"))
        RecordType.LEAVES -> setOf(period(row, "employee_id", "requested_at"))
        RecordType.REQUESTS -> setOf(period(row, "requester_id", "created_at"))
        RecordType.TASKS -> setOf(period(row, "assigned_to", "assigned_at"))
        RecordType.FEEDBACK -> setOf(period(row, "employee_id", "created_at"))
        RecordType.TASK_CHANGES -> setOfNotNull(impact.taskPeriod(row.number("task_id")))
        RecordType.REVIEWS -> {
            val current = period(row, "employee_id", "reviewed_at")
            // The next review uses the current review as its baseline.
            val next = impact.nextReviewPeriod(current.employeeId, row.number("period_year"), row.number("period_quarter"))
            setOfNotNull(current, next)
        }
        RecordType.MEETINGS -> if (row["meeting_type"] == "team") {
            val date = row.date("starts_at")
            impact.activeTeamMembers(row.number("organizer_id"), date)
                .mapTo(linkedSetOf()) { EmployeeMonth(it, date.withDayOfMonth(1)) }
        } else emptySet()
        RecordType.PARTICIPANTS -> setOfNotNull(
            impact.teamMeetingDate(row.number("meeting_id"))?.let { date ->
                EmployeeMonth(row.number("employee_id"), date.withDayOfMonth(1))
            },
        )
        RecordType.EMPLOYEES -> impact.employeePeriods(row.number("employee_id"))
        else -> emptySet()
    }

    private fun period(row: Map<String, Any?>, id: String, date: String) =
        EmployeeMonth(row.number(id), row.date(date).withDayOfMonth(1))

    private fun Map<String, Any?>.number(field: String) = (getValue(field) as Number).toInt()

    private fun Map<String, Any?>.date(field: String) = LocalDate.parse(getValue(field).toString().take(10))

    fun assess(keys: Set<EmployeeMonth>): List<AnalysisResult> = keys.map(::assess)

    private fun assess(key: EmployeeMonth): AnalysisResult = try {
        val features = repository.features(key)
        val prediction = features?.let(model::score)
        when {
            features == null -> AnalysisResult(key.employeeId, key.month, "no_features")
            prediction == null -> AnalysisResult(key.employeeId, key.month, "analysis_failed")
            else -> {
                val (score, level) = prediction
                repository.save(key, score, level)
                AnalysisResult(key.employeeId, key.month, "scored", score, level)
            }
        }
    } catch (exception: DataAccessException) {
        logger.warn("Analysis failed for employee {} in {}", key.employeeId, key.month, exception)
        AnalysisResult(key.employeeId, key.month, "analysis_failed")
    }

    fun health() = mapOf(
        "backend" to true,
        "database" to try { repository.isHealthy() } catch (_: DataAccessException) { false },
        "model" to model.isHealthy(),
    )
}
