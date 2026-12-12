package com.workplacemobbing.backend.records

import com.workplacemobbing.backend.risk.AnalysisResult
import com.workplacemobbing.backend.risk.EmployeeMonth
import com.workplacemobbing.backend.risk.RiskService
import org.springframework.http.HttpStatus
import org.springframework.stereotype.Service
import org.springframework.transaction.support.TransactionTemplate
import org.springframework.web.server.ResponseStatusException
import java.time.LocalDate
import java.time.LocalTime

data class RecordMutation(val record: Map<String, Any?>?, val analyses: List<AnalysisResult>)

@Service
class RecordService(
    private val repository: RecordRepository,
    private val risk: RiskService,
    private val transaction: TransactionTemplate,
) {
    fun list(type: RecordType, limit: Int, offset: Int) = repository.list(type, limit, offset)

    fun get(type: RecordType, id: Int) = repository.find(type, id)
        ?: throw ResponseStatusException(HttpStatus.NOT_FOUND, "Record not found")

    fun create(type: RecordType, fields: Map<String, Any?>): RecordMutation {
        validate(type, fields)
        return mutate(type, null, true) {
            get(type, repository.insert(type, fields)).also { validateRecord(type, it) }
        }
    }

    fun update(type: RecordType, id: Int, fields: Map<String, Any?>): RecordMutation {
        validate(type, fields)
        val affectsRisk = type != RecordType.EMPLOYEES ||
            fields.keys.any { it in setOf("manager_id", "hire_date", "termination_date") }
        return mutate(type, id, affectsRisk) {
            repository.update(type, id, fields)
            get(type, id).also { validateRecord(type, it) }
        }
    }

    fun delete(type: RecordType, id: Int): RecordMutation = mutate(type, id, true) { old ->
        if (type == RecordType.EMPLOYEES) {
            val today = LocalDate.now()
            val previousEnd = old?.get("termination_date")?.let { LocalDate.parse(it.toString()) }
            if (previousEnd == null || previousEnd > today) {
                repository.update(type, id, mapOf("termination_date" to today))
            }
            get(type, id).also { validateRecord(type, it) }
        } else {
            repository.delete(type, id)
            null
        }
    }

    private fun mutate(
        type: RecordType,
        id: Int?,
        affectsRisk: Boolean,
        write: (Map<String, Any?>?) -> Map<String, Any?>?,
    ): RecordMutation = risk.withWriteLock {
        val (record, keys) = checkNotNull(transaction.execute {
            val oldRecord = id?.let { get(type, it) }
            val keys = linkedSetOf<EmployeeMonth>()
            if (affectsRisk && oldRecord != null) keys += risk.affectedPeriods(type, oldRecord)
            val newRecord = write(oldRecord)
            if (affectsRisk && newRecord != null) keys += risk.affectedPeriods(type, newRecord)
            // Remove outdated scores in the same transaction as the underlying edit.
            risk.invalidate(keys)
            newRecord to keys
        })
        RecordMutation(record, risk.assess(keys))
    }

    private fun validate(type: RecordType, fields: Map<String, Any?>) {
        val unknown = fields.keys - type.columns
        if (unknown.isNotEmpty()) badInput("Unknown or read-only fields: ${unknown.joinToString()}")
        if (fields.isEmpty()) badInput("Supply at least one field")
        if (fields.values.any { it != null && it !is String && it !is Number && it !is Boolean }) {
            badInput("Field values must be strings, numbers, booleans or null")
        }
    }

    private fun validateRecord(type: RecordType, record: Map<String, Any?>) {
        when (type) {
            RecordType.EMPLOYEES -> {
                val hire = LocalDate.parse(record.getValue("hire_date").toString())
                val end = record["termination_date"]?.let { LocalDate.parse(it.toString()) }
                if (end != null && end < hire) badInput("Termination date cannot precede hire date")
                if (record["manager_id"] == record["employee_id"]) badInput("An employee cannot manage themselves")
            }
            RecordType.ATTENDANCE -> {
                val start = LocalTime.parse(record.getValue("check_in").toString())
                val end = LocalTime.parse(record.getValue("check_out").toString())
                if (end <= start) badInput("Check-out must be later than check-in")
            }
            RecordType.LEAVES -> {
                val pending = record["status"] == "pending"
                val decisionAt = record["decided_at"]?.toString()
                val hasDecider = record["decided_by"] != null
                if (pending && (decisionAt != null || hasDecider) || !pending && (decisionAt == null || !hasDecider)) {
                    badInput("Decision time and decision maker must match the leave status")
                }
                if (decisionAt != null && decisionAt < record.getValue("requested_at").toString()) {
                    badInput("A leave decision cannot precede the request")
                }
            }
            RecordType.TASKS -> {
                val done = record["status"] == "done"
                if (done != (record["completed_at"] != null) || done != (record["actual_hours"] != null)) {
                    badInput("Completion time and actual effort must match task status")
                }
                if ((record.getValue("estimated_hours") as Number).toDouble() <= 0) badInput("Estimated effort must be positive")
            }
            else -> Unit
        }
    }

    private fun badInput(message: String): Nothing = throw ResponseStatusException(HttpStatus.BAD_REQUEST, message)
}
