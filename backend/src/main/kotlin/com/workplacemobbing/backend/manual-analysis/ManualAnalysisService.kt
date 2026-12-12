package com.workplacemobbing.backend.manualanalysis

import com.workplacemobbing.backend.model.ModelService
import com.workplacemobbing.backend.risk.RiskRepository
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionTemplate
import org.springframework.web.server.ResponseStatusException
import java.math.BigDecimal
import java.math.RoundingMode
import java.time.LocalDate

@Service
class ManualAnalysisService(
    private val repository: ManualAnalysisRepository,
    private val riskRepository: RiskRepository,
    private val model: ModelService,
    private val transaction: TransactionTemplate,
) {
    fun list(employeeId: Int?, month: LocalDate?, limit: Int, offset: Int): List<ManualAnalysisResponse> {
        month?.let(::validateMonth)
        if (limit !in 1..500 || offset < 0) throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid limit or offset")
        return repository.list(employeeId, month, limit, offset)
    }

    fun get(id: Int): ManualAnalysisResponse = repository.find(id) ?: notFound()

    fun create(request: ManualAnalysisRequest): ManualAnalysisResponse {
        val features = prepare(request)
        val score = model.score(features)
        return checkNotNull(transaction.execute { get(repository.insert(request, features, score)) })
    }

    fun update(id: Int, request: ManualAnalysisRequest): ManualAnalysisResponse {
        get(id)
        val features = prepare(request)
        val score = model.score(features)
        return checkNotNull(transaction.execute {
            repository.update(id, request, features, score)
            get(id)
        })
    }

    fun delete(id: Int) {
        if (!repository.delete(id)) notFound()
    }

    private fun prepare(request: ManualAnalysisRequest): Map<String, Double> {
        validateMonth(request.periodMonth)
        if (!riskRepository.employeeExists(request.employeeId)) {
            throw ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found")
        }
        return features(request.summary)
    }

    private fun validateMonth(month: LocalDate) {
        if (month.dayOfMonth != 1 || month.year !in 1000..9999) {
            throw ResponseStatusException(HttpStatus.BAD_REQUEST, "Use the first day of a supported month")
        }
    }

    private fun notFound(): Nothing = throw ResponseStatusException(HttpStatus.NOT_FOUND, "Manual analysis not found")

    internal fun features(summary: ManualSummary): Map<String, Double> {
        val attendance = summary.attendance
        val leaves = summary.leaves
        val tasks = summary.tasks
        val requests = summary.requests
        val meetings = summary.meetings
        val feedback = summary.feedback
        val performance = summary.performance
        if (attendance.weekendWorkDays !in 0..10) badSummary("weekend_work_days must be between 0 and 10")
        checkSubset(0, leaves.requested, "leave requests")
        checkSubset(leaves.decided, leaves.requested, "decided leave requests")
        checkSubset(leaves.rejected, leaves.decided, "rejected leave requests")
        checkSubset(tasks.afterHours, tasks.total, "after-hours tasks")
        checkSubset(tasks.shortDeadline, tasks.total, "short-deadline tasks")
        checkSubset(tasks.completed, tasks.total, "completed tasks")
        checkSubset(tasks.late, tasks.completed, "late tasks")
        if (tasks.deadlineShortenings < 0 || tasks.priorityIncreases < 0 ||
            (tasks.total == 0 && (tasks.deadlineShortenings > 0 || tasks.priorityIncreases > 0))
        ) badSummary("Task changes require tasks and nonnegative counts")
        checkSubset(requests.answered, requests.total, "answered requests")
        checkSubset(requests.unresolved, requests.total, "unresolved requests")
        checkSubset(meetings.accessLosses, meetings.expected, "meeting access losses")
        checkSubset(meetings.lateInvitations, meetings.expected, "late invitations")
        checkSubset(feedback.publicNegative, feedback.total, "negative public feedback")
        val score = performance?.score?.let(::performanceScore)
        val previousScore = performance?.previousScore?.let(::performanceScore)
        if (score == null && attendance.overtimeHours.signum() == 0 && attendance.weekendWorkDays == 0 &&
            leaves.requested == 0 && tasks.total == 0 && requests.total == 0 && meetings.expected == 0 && feedback.total == 0
        ) badSummary("Supply at least one monthly observation")

        return linkedMapOf(
            "overtime_hours" to metric(attendance.overtimeHours, 1, "overtime_hours"),
            "weekend_work_days" to attendance.weekendWorkDays.toDouble(),
            "leave_request_count" to leaves.requested.toDouble(),
            "decided_leave_count" to leaves.decided.toDouble(),
            "pending_leave_count" to (leaves.requested - leaves.decided).toDouble(),
            "leave_rejection_rate" to ratio(leaves.rejected, leaves.decided),
            "leave_decision_hours" to observedMetric(leaves.averageDecisionHours, leaves.decided, 1, "average_decision_hours"),
            "task_count" to tasks.total.toDouble(),
            "after_hours_task_rate" to ratio(tasks.afterHours, tasks.total),
            "short_deadline_task_rate" to ratio(tasks.shortDeadline, tasks.total),
            "late_task_rate" to ratio(tasks.late, tasks.completed),
            "actual_estimated_effort_ratio" to observedMetric(tasks.actualEstimatedEffortRatio, tasks.completed, 2, "actual_estimated_effort_ratio"),
            "deadline_shortening_count" to tasks.deadlineShortenings.toDouble(),
            "priority_increase_count" to tasks.priorityIncreases.toDouble(),
            "request_count" to requests.total.toDouble(),
            "answered_request_count" to requests.answered.toDouble(),
            "unresolved_request_count" to requests.unresolved.toDouble(),
            "unanswered_request_rate" to ratio(requests.total - requests.answered, requests.total),
            "average_response_hours" to observedMetric(requests.averageResponseHours, requests.answered, 1, "average_response_hours"),
            "meeting_access_loss_rate" to ratio(meetings.accessLosses, meetings.expected),
            "late_invitation_rate" to ratio(meetings.lateInvitations, meetings.expected),
            "feedback_count" to feedback.total.toDouble(),
            "public_negative_feedback_rate" to ratio(feedback.publicNegative, feedback.total),
            "has_performance_review" to if (score != null) 1.0 else 0.0,
            "performance_score" to (score?.toDouble() ?: 0.0),
            "has_performance_change" to if (previousScore != null) 1.0 else 0.0,
            "performance_score_change" to if (score != null && previousScore != null) (score - previousScore).toDouble() else 0.0,
        )
    }

    private fun checkSubset(count: Int, total: Int, name: String) {
        if (count !in 0..total) badSummary("Invalid $name count")
    }

    private fun ratio(count: Int, total: Int): Double = if (total == 0) 0.0 else
        BigDecimal.valueOf(count.toLong()).divide(BigDecimal.valueOf(total.toLong()), 3, RoundingMode.HALF_UP).toDouble()

    private fun metric(value: BigDecimal, scale: Int, name: String): Double {
        if (value.signum() < 0 || !value.toDouble().isFinite()) badSummary("$name must be finite and nonnegative")
        return value.setScale(scale, RoundingMode.HALF_UP).toDouble()
    }

    private fun observedMetric(value: BigDecimal?, count: Int, scale: Int, name: String): Double {
        if (count == 0 && value != null && value.signum() != 0) badSummary("$name requires observations")
        if (count > 0 && value == null) badSummary("$name is required when there are observations")
        return metric(value ?: BigDecimal.ZERO, scale, name)
    }

    private fun performanceScore(score: BigDecimal): BigDecimal {
        if (score < BigDecimal.ONE || score > BigDecimal.valueOf(5)) badSummary("Performance scores must be between 1 and 5")
        return score.setScale(1, RoundingMode.HALF_UP)
    }

    private fun badSummary(message: String): Nothing = throw ResponseStatusException(HttpStatus.BAD_REQUEST, message)
}
