package com.workplacemobbing.backend

import java.sql.Date
import java.sql.Time
import java.sql.Timestamp

internal fun Map<String, Any?>.withLocalDates(): Map<String, Any?> = mapValues { (_, value) ->
    when (value) {
        is Date -> value.toLocalDate()
        is Time -> value.toLocalTime()
        is Timestamp -> value.toLocalDateTime()
        else -> value
    }
}
