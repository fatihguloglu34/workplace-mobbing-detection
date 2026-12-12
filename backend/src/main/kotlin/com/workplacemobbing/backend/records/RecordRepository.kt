package com.workplacemobbing.backend.records

import com.workplacemobbing.backend.withLocalDates
import org.springframework.jdbc.core.namedparam.MapSqlParameterSource
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate
import org.springframework.jdbc.support.GeneratedKeyHolder
import org.springframework.stereotype.Repository

@Repository
class RecordRepository(private val jdbc: NamedParameterJdbcTemplate) {
    fun list(type: RecordType, limit: Int, offset: Int): List<Map<String, Any?>> = jdbc.queryForList(
        "SELECT * FROM `${type.table}` ORDER BY `${type.id}` LIMIT :limit OFFSET :offset",
        mapOf("limit" to limit, "offset" to offset),
    ).map { it.withLocalDates() }

    fun find(type: RecordType, id: Int): Map<String, Any?>? = jdbc.queryForList(
        "SELECT * FROM `${type.table}` WHERE `${type.id}` = :id", mapOf("id" to id),
    ).singleOrNull()?.withLocalDates()

    fun insert(type: RecordType, fields: Map<String, Any?>): Int {
        val columns = fields.keys.joinToString { "`$it`" }
        val values = fields.keys.joinToString { ":$it" }
        val key = GeneratedKeyHolder()
        jdbc.update(
            "INSERT INTO `${type.table}` ($columns) VALUES ($values)",
            MapSqlParameterSource(fields), key, arrayOf(type.id),
        )
        return checkNotNull(key.key).toInt()
    }

    fun update(type: RecordType, id: Int, fields: Map<String, Any?>) {
        val assignments = fields.keys.joinToString { "`$it` = :$it" }
        jdbc.update(
            "UPDATE `${type.table}` SET $assignments WHERE `${type.id}` = :recordId",
            fields + ("recordId" to id),
        )
    }

    fun delete(type: RecordType, id: Int) {
        jdbc.update("DELETE FROM `${type.table}` WHERE `${type.id}` = :id", mapOf("id" to id))
    }
}
