package com.kaizen.fitness

import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Mass
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.LocalDate
import java.time.Period
import java.time.ZoneId
import kotlin.math.roundToInt

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

    private val stepPermissions = setOf(
        HealthPermission.getReadPermission(StepsRecord::class)
    )
    private val workoutPermissions = setOf(
        HealthPermission.getWritePermission(ExerciseSessionRecord::class)
    )
    private val weightReadPermission = HealthPermission.getReadPermission(WeightRecord::class)
    private val weightWritePermission = HealthPermission.getWritePermission(WeightRecord::class)
    private val weightPermissions = setOf(weightReadPermission, weightWritePermission)

    private val nutritionReadPermission = HealthPermission.getReadPermission(NutritionRecord::class)
    private val nutritionWritePermission = HealthPermission.getWritePermission(NutritionRecord::class)
    private val nutritionPermissions = setOf(nutritionReadPermission, nutritionWritePermission)

    private val activeCaloriesReadPermission =
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)

    private fun sdkStatus(): Int = HealthConnectClient.getSdkStatus(context)

    private fun clientOrNull(): HealthConnectClient? =
        if (sdkStatus() == HealthConnectClient.SDK_AVAILABLE) {
            HealthConnectClient.getOrCreate(context)
        } else {
            null
        }

    private fun permissionFlags(granted: Set<String>): JSObject {
        return JSObject()
            .put("steps", granted.containsAll(stepPermissions))
            .put("workouts", granted.containsAll(workoutPermissions))
            .put("weight", granted.containsAll(weightPermissions))
            .put("nutrition", granted.containsAll(nutritionPermissions))
            .put("activeCalories", granted.contains(activeCaloriesReadPermission))
    }

    private fun parseDate(raw: String?, fallback: LocalDate): LocalDate {
        if (raw.isNullOrBlank()) return fallback
        return try {
            LocalDate.parse(raw)
        } catch (_: Exception) {
            fallback
        }
    }

    private fun parseInstant(raw: String?, fallback: Instant): Instant {
        if (raw.isNullOrBlank()) return fallback
        return try {
            Instant.parse(raw)
        } catch (_: Exception) {
            fallback
        }
    }

    @PluginMethod
    fun isAvailable(call: PluginCall) {
        val status = sdkStatus()
        val ret = JSObject()
        ret.put("available", status == HealthConnectClient.SDK_AVAILABLE)
        ret.put(
            "status",
            when (status) {
                HealthConnectClient.SDK_AVAILABLE -> "available"
                HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
                else -> "unavailable"
            }
        )
        call.resolve(ret)
    }

    @PluginMethod
    fun hasStepPermission(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("granted", false))
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                call.resolve(JSObject().put("granted", granted.containsAll(stepPermissions)))
            } catch (e: Exception) {
                call.reject("Failed to check Health Connect permissions: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun requestStepPermission(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.reject("Health Connect is not available on this device", "UNAVAILABLE")
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.containsAll(stepPermissions)) {
                    call.resolve(JSObject().put("granted", true))
                    return@launch
                }
                val intent = PermissionController.createRequestPermissionResultContract()
                    .createIntent(context, stepPermissions)
                startActivityForResult(call, intent, "handleStepPermissionResult")
            } catch (e: Exception) {
                call.reject("Failed to request Health Connect permission: ${e.message}", e)
            }
        }
    }

    @ActivityCallback
    fun handleStepPermissionResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val granted = PermissionController.createRequestPermissionResultContract()
            .parseResult(result.resultCode, result.data)
        call.resolve(JSObject().put("granted", granted.containsAll(stepPermissions)))
    }

    @PluginMethod
    fun getPermissionStatus(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(permissionFlags(emptySet()))
            return
        }
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                call.resolve(permissionFlags(granted))
            } catch (e: Exception) {
                call.reject("Failed to read permission status: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun requestSyncPermissions(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(permissionFlags(emptySet()))
            return
        }
        val requested = mutableSetOf<String>()
        val categories = call.getArray("categories")
        if (categories != null && categories.length() > 0) {
            for (i in 0 until categories.length()) {
                when (categories.optString(i)) {
                    "steps" -> requested.addAll(stepPermissions)
                    "workouts" -> requested.addAll(workoutPermissions)
                    "weight" -> requested.addAll(weightPermissions)
                    "nutrition" -> requested.addAll(nutritionPermissions)
                }
            }
        } else {
            requested.addAll(stepPermissions)
            requested.addAll(workoutPermissions)
            requested.addAll(weightPermissions)
            requested.addAll(nutritionPermissions)
        }

        if (requested.isEmpty()) {
            scope.launch {
                val granted = try {
                    client.permissionController.getGrantedPermissions()
                } catch (_: Exception) {
                    emptySet()
                }
                call.resolve(permissionFlags(granted))
            }
            return
        }

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (granted.containsAll(requested)) {
                    call.resolve(permissionFlags(granted))
                    return@launch
                }
                val intent = PermissionController.createRequestPermissionResultContract()
                    .createIntent(context, requested)
                startActivityForResult(call, intent, "handleSyncPermissionsResult")
            } catch (e: Exception) {
                call.reject("Failed to request sync permissions: ${e.message}", e)
            }
        }
    }

    @ActivityCallback
    fun handleSyncPermissionsResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val client = clientOrNull()
        scope.launch {
            val granted = try {
                val fromResult = PermissionController.createRequestPermissionResultContract()
                    .parseResult(result.resultCode, result.data)
                if (client != null) {
                    fromResult + client.permissionController.getGrantedPermissions()
                } else {
                    fromResult
                }
            } catch (_: Exception) {
                emptySet()
            }
            call.resolve(permissionFlags(granted))
        }
    }

    @PluginMethod
    fun getStepsForRange(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.reject("Health Connect is not available on this device", "UNAVAILABLE")
            return
        }
        val end = parseDate(call.getString("endDate"), LocalDate.now())
        val start = parseDate(call.getString("startDate"), end.minusDays(13))
        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(stepPermissions)) {
                    call.reject("Step permission not granted", "PERMISSION_DENIED")
                    return@launch
                }
                val response = client.aggregateGroupByPeriod(
                    AggregateGroupByPeriodRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(
                            start.atStartOfDay(),
                            end.plusDays(1).atStartOfDay()
                        ),
                        timeRangeSlicer = Period.ofDays(1)
                    )
                )
                val days = JSArray()
                for (bucket in response) {
                    val day = JSObject()
                    day.put("date", bucket.startTime.toLocalDate().toString())
                    day.put("steps", bucket.result[StepsRecord.COUNT_TOTAL] ?: 0L)
                    days.put(day)
                }
                call.resolve(JSObject().put("days", days))
            } catch (e: Exception) {
                call.reject("Failed to read steps: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun writeWorkoutSession(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("written", false))
            return
        }
        val title = call.getString("title")?.takeIf { it.isNotBlank() } ?: "Kaizen Workout"
        val now = Instant.now()
        val rawStart = parseInstant(call.getString("startedAt"), now.minusSeconds(1800))
        val rawEnd = parseInstant(call.getString("completedAt"), now)
        val endTime = if (rawEnd.isAfter(rawStart)) rawEnd else rawStart.plusSeconds(60)
        val activeCalories = call.getDouble("activeCalories")
        val notes = if (activeCalories != null && activeCalories > 0) {
            "Logged in Kaizen (est. ${activeCalories.roundToInt()} kcal)"
        } else {
            "Logged in Kaizen"
        }
        val zoneOffset = ZoneId.systemDefault().rules.getOffset(rawStart)
        val endZoneOffset = ZoneId.systemDefault().rules.getOffset(endTime)

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(workoutPermissions)) {
                    call.resolve(JSObject().put("written", false))
                    return@launch
                }
                val session = ExerciseSessionRecord(
                    startTime = rawStart,
                    startZoneOffset = zoneOffset,
                    endTime = endTime,
                    endZoneOffset = endZoneOffset,
                    exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING,
                    title = title,
                    notes = notes,
                    metadata = Metadata.manualEntry()
                )
                client.insertRecords(listOf(session))
                call.resolve(JSObject().put("written", true))
            } catch (e: Exception) {
                call.reject("Failed to write workout session: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun readWeightEntries(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("entries", JSArray()))
            return
        }
        val zone = ZoneId.systemDefault()
        val end = parseDate(call.getString("endDate"), LocalDate.now())
        val start = parseDate(call.getString("startDate"), end.minusDays(13))
        val startInstant = start.atStartOfDay(zone).toInstant()
        val endInstant = end.plusDays(1).atStartOfDay(zone).toInstant()

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.contains(weightReadPermission)) {
                    call.resolve(JSObject().put("entries", JSArray()))
                    return@launch
                }
                val response = client.readRecords(
                    ReadRecordsRequest(
                        recordType = WeightRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(startInstant, endInstant)
                    )
                )
                val latestByDate = mutableMapOf<String, WeightRecord>()
                for (record in response.records) {
                    if (record.metadata.dataOrigin.packageName == context.packageName) continue
                    val dateKey = record.time.atZone(zone).toLocalDate().toString()
                    val existing = latestByDate[dateKey]
                    if (existing == null || record.time.isAfter(existing.time)) {
                        latestByDate[dateKey] = record
                    }
                }
                val entries = JSArray()
                for ((dateKey, record) in latestByDate.toSortedMap()) {
                    entries.put(
                        JSObject()
                            .put("date", dateKey)
                            .put("weightKg", record.weight.inKilograms)
                            .put("source", record.metadata.dataOrigin.packageName)
                    )
                }
                call.resolve(JSObject().put("entries", entries))
            } catch (e: Exception) {
                call.reject("Failed to read weight entries: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun writeWeightEntry(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("written", false))
            return
        }
        val weightKg = call.getDouble("weightKg") ?: run {
            call.resolve(JSObject().put("written", false))
            return
        }
        if (weightKg <= 0.0 || weightKg > 500.0) {
            call.resolve(JSObject().put("written", false))
            return
        }
        val zone = ZoneId.systemDefault()
        val date = parseDate(call.getString("date"), LocalDate.now())
        val recordInstant = if (date == LocalDate.now()) {
            Instant.now()
        } else {
            date.atTime(8, 0).atZone(zone).toInstant()
        }
        val zoneOffset = zone.rules.getOffset(recordInstant)

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.contains(weightWritePermission)) {
                    call.resolve(JSObject().put("written", false))
                    return@launch
                }
                val record = WeightRecord(
                    time = recordInstant,
                    zoneOffset = zoneOffset,
                    weight = Mass.kilograms(weightKg),
                    metadata = Metadata.manualEntry()
                )
                client.insertRecords(listOf(record))
                call.resolve(JSObject().put("written", true))
            } catch (e: Exception) {
                call.reject("Failed to write weight entry: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun readNutritionSummary(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("days", JSArray()))
            return
        }
        val zone = ZoneId.systemDefault()
        val end = parseDate(call.getString("endDate"), LocalDate.now())
        val start = parseDate(call.getString("startDate"), end.minusDays(13))
        val startInstant = start.atStartOfDay(zone).toInstant()
        val endInstant = end.plusDays(1).atStartOfDay(zone).toInstant()

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.contains(nutritionReadPermission)) {
                    call.resolve(JSObject().put("days", JSArray()))
                    return@launch
                }
                val response = client.readRecords(
                    ReadRecordsRequest(
                        recordType = NutritionRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(startInstant, endInstant)
                    )
                )
                data class Totals(
                    var calories: Double = 0.0,
                    var protein: Double = 0.0,
                    var carbs: Double = 0.0,
                    var fat: Double = 0.0
                )
                val byDate = mutableMapOf<String, Totals>()
                for (record in response.records) {
                    if (record.metadata.dataOrigin.packageName == context.packageName) continue
                    val dateKey = record.startTime.atZone(zone).toLocalDate().toString()
                    val t = byDate.getOrPut(dateKey) { Totals() }
                    t.calories += record.energy?.inKilocalories ?: 0.0
                    t.protein += record.protein?.inGrams ?: 0.0
                    t.carbs += record.totalCarbohydrate?.inGrams ?: 0.0
                    t.fat += record.totalFat?.inGrams ?: 0.0
                }
                val days = JSArray()
                for ((dateKey, t) in byDate.toSortedMap()) {
                    if (t.calories <= 0.0 && t.protein <= 0.0) continue
                    days.put(
                        JSObject()
                            .put("date", dateKey)
                            .put("calories", t.calories.roundToInt())
                            .put("protein", (t.protein * 10.0).roundToInt() / 10.0)
                            .put("carbs", (t.carbs * 10.0).roundToInt() / 10.0)
                            .put("fat", (t.fat * 10.0).roundToInt() / 10.0)
                    )
                }
                call.resolve(JSObject().put("days", days))
            } catch (e: Exception) {
                call.reject("Failed to read nutrition summary: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun writeNutritionEntry(call: PluginCall) {
        val client = clientOrNull() ?: run {
            call.resolve(JSObject().put("written", false))
            return
        }
        val calories = call.getDouble("calories") ?: 0.0
        val protein = call.getDouble("protein") ?: 0.0
        val carbs = call.getDouble("carbs")
        val fat = call.getDouble("fat")
        val name = call.getString("name")?.takeIf { it.isNotBlank() } ?: "Kaizen Meal"
        if (calories <= 0.0 && protein <= 0.0) {
            call.resolve(JSObject().put("written", false))
            return
        }
        val zone = ZoneId.systemDefault()
        val date = parseDate(call.getString("date"), LocalDate.now())
        val startTime = if (date == LocalDate.now()) {
            Instant.now().minusSeconds(60)
        } else {
            date.atTime(12, 0).atZone(zone).toInstant()
        }
        val endTime = startTime.plusSeconds(60)
        val zoneOffset = zone.rules.getOffset(startTime)

        scope.launch {
            try {
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.contains(nutritionWritePermission)) {
                    call.resolve(JSObject().put("written", false))
                    return@launch
                }
                val record = NutritionRecord(
                    startTime = startTime,
                    startZoneOffset = zoneOffset,
                    endTime = endTime,
                    endZoneOffset = zoneOffset,
                    name = name,
                    energy = Energy.kilocalories(calories.coerceAtLeast(0.0)),
                    protein = Mass.grams(protein.coerceAtLeast(0.0)),
                    totalCarbohydrate = carbs?.let { Mass.grams(it.coerceAtLeast(0.0)) },
                    totalFat = fat?.let { Mass.grams(it.coerceAtLeast(0.0)) },
                    metadata = Metadata.manualEntry()
                )
                client.insertRecords(listOf(record))
                call.resolve(JSObject().put("written", true))
            } catch (e: Exception) {
                call.reject("Failed to write nutrition entry: ${e.message}", e)
            }
        }
    }

    @PluginMethod
    fun openHealthConnectSettings(call: PluginCall) {
        try {
            val intent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            call.resolve(JSObject().put("opened", true))
        } catch (_: Exception) {
            try {
                val fallback = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.parse("package:${context.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(fallback)
                call.resolve(JSObject().put("opened", true))
            } catch (e: Exception) {
                call.reject("Could not open Health Connect settings: ${e.message}", e)
            }
        }
    }

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }
}
