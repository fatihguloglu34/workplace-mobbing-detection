package com.workplacemobbing.backend.manualanalysis

import java.math.BigDecimal
import java.time.LocalDate

data class ManualAnalysisRequest(val employeeId: Int, val periodMonth: LocalDate, val summary: ManualSummary)

data class ManualSummary(
    val attendance: AttendanceSummary = AttendanceSummary(),
    val leaves: LeaveSummary = LeaveSummary(0, 0, 0),
    val tasks: TaskSummary = TaskSummary(0),
    val requests: RequestSummary = RequestSummary(0, 0, 0),
    val meetings: MeetingSummary = MeetingSummary(0, 0, 0),
    val feedback: FeedbackSummary = FeedbackSummary(0, 0),
    val performance: PerformanceSummary? = null,
)

data class AttendanceSummary(val overtimeHours: BigDecimal = BigDecimal.ZERO, val weekendWorkDays: Int = 0)
data class LeaveSummary(val requested: Int, val decided: Int, val rejected: Int, val averageDecisionHours: BigDecimal? = null)
data class TaskSummary(
    val total: Int,
    val afterHours: Int = 0,
    val shortDeadline: Int = 0,
    val completed: Int = 0,
    val late: Int = 0,
    val actualEstimatedEffortRatio: BigDecimal? = null,
    val deadlineShortenings: Int = 0,
    val priorityIncreases: Int = 0,
)
data class RequestSummary(val total: Int, val answered: Int, val unresolved: Int, val averageResponseHours: BigDecimal? = null)
data class MeetingSummary(val expected: Int, val accessLosses: Int, val lateInvitations: Int)
data class FeedbackSummary(val total: Int, val publicNegative: Int)
data class PerformanceSummary(val score: BigDecimal, val previousScore: BigDecimal? = null)
