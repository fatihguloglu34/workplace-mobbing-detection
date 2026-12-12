package com.workplacemobbing.backend.manualanalysis

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.http.HttpStatus
import org.springframework.web.server.ResponseStatusException
import java.math.BigDecimal

@SpringBootTest
class ManualAnalysisServiceTest @Autowired constructor(private val service: ManualAnalysisService) {
    @Test
    fun derivesRatesAndPerformanceUsingTheirOwnDenominators() {
        val summary = ManualSummary(
            leaves = LeaveSummary(4, 2, 1, BigDecimal("1.5")),
            tasks = TaskSummary(12, shortDeadline = 3, completed = 5, late = 1, actualEstimatedEffortRatio = BigDecimal("1.1")),
            requests = RequestSummary(4, 1, 3, BigDecimal("6")),
            meetings = MeetingSummary(3, 1, 1),
            feedback = FeedbackSummary(5, 1),
            performance = PerformanceSummary(BigDecimal("2.7"), BigDecimal("3.5")),
        )
        val features = service.features(summary)

        assertEquals(27, features.size)
        assertEquals(2.0, features["pending_leave_count"])
        assertEquals(0.5, features["leave_rejection_rate"])
        assertEquals(0.25, features["short_deadline_task_rate"])
        assertEquals(0.2, features["late_task_rate"])
        assertEquals(0.75, features["unanswered_request_rate"])
        assertEquals(0.333, features["meeting_access_loss_rate"])
        assertEquals(0.2, features["public_negative_feedback_rate"])
        assertEquals(1.0, features["has_performance_change"])
        assertEquals(-0.8, features["performance_score_change"])
    }

    @Test
    fun rejectsInconsistentCountsAndAnUnreportedAverage() {
        listOf(
            ManualSummary(tasks = TaskSummary(2, shortDeadline = 3)),
            ManualSummary(requests = RequestSummary(2, 1, 1)),
            ManualSummary(leaves = LeaveSummary(1, 1, 2, BigDecimal.ONE)),
        ).forEach { summary ->
            val exception = assertThrows(ResponseStatusException::class.java) { service.features(summary) }
            assertEquals(HttpStatus.BAD_REQUEST, exception.statusCode)
        }
    }

    @Test
    fun aMonthWithOnlyExpectedMeetingsStillHasObservations() {
        val features = service.features(ManualSummary(meetings = MeetingSummary(2, 0, 0)))
        assertEquals(0.0, features["meeting_access_loss_rate"])
        assertEquals(0.0, features["public_negative_feedback_rate"])
    }
}
