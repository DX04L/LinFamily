package org.linfamily.vitalx.sync

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.time.Instant
import java.time.ZoneId

private val permissions = setOf(
    HealthPermission.getReadPermission(StepsRecord::class),
    HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
)
private const val PROVIDER = "com.google.android.apps.healthdata"
private const val WEBSITE = "https://linfamily.pages.dev/vital-x/"
private const val PRIVACY = "Vital-X Sync 只讀取經你允許的步數和活動消耗熱量，以台北日期彙總最近七天。不讀其他健康資料，不上傳、不使用 AI、不保留帳號或健康資料。只有你選擇儲存同步檔並在 Vital-X 確認匯入時，資料才會存入目前登入的帳號。可在 Health Connect 隨時撤銷權限；同步後可自行刪除手機上的檔案。"

class MainActivity : ComponentActivity() {
    private lateinit var status: TextView
    private lateinit var sync: Button
    private var snapshot: String? = null
    private val requestAccess = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) { granted ->
        if (granted.containsAll(permissions)) collect() else status.text = "請允許步數及活動消耗熱量的讀取權限後再試。"
    }
    private val saveFile = registerForActivityResult(ActivityResultContracts.CreateDocument("application/json")) { uri ->
        val payload = snapshot
        snapshot = null
        if (uri == null || payload == null) { status.text = "未儲存同步檔。"; sync.isEnabled = true; return@registerForActivityResult }
        lifecycleScope.launch {
            try {
                withContext(Dispatchers.IO) {
                    val stream = contentResolver.openOutputStream(uri, "wt") ?: error("無法開啟檔案")
                    stream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                }
                status.text = "同步檔已儲存。請開啟 Vital-X，選擇「同步 Health Connect」並匯入。"
            } catch (_: Exception) { status.text = "儲存失敗，請再試一次。" }
            finally { sync.isEnabled = true }
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pad = (24 * resources.displayMetrics.density).toInt()
        val layout = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(pad,pad,pad,pad) }
        fun label(value: String, size: Float) = TextView(this).apply { text = value; textSize = size; setPadding(0,12,0,12) }
        layout.addView(label("Vital-X Sync", 28f))
        layout.addView(label("Health Connect · 步數與活動消耗熱量",16f))
        status = label("按下讀取並同步，即可產生最近七天的同步檔。",16f)
        layout.addView(status)
        sync = Button(this).apply { text = "讀取並儲存同步檔"; setOnClickListener { checkAccess() } }
        layout.addView(sync)
        layout.addView(Button(this).apply { text = "開啟 Vital-X"; setOnClickListener { startActivity(Intent(Intent.ACTION_VIEW,Uri.parse(WEBSITE))) } })
        layout.addView(label(PRIVACY,14f))
        setContentView(ScrollView(this).apply { addView(layout) })
    }
    private fun checkAccess() {
        when (HealthConnectClient.getSdkStatus(this, PROVIDER)) {
            HealthConnectClient.SDK_UNAVAILABLE -> { status.text = "此手機不支援 Health Connect。"; return }
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> { status.text = "請先安裝或更新 Google Health Connect。"; return }
        }
        lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(this@MainActivity)
                if (client.permissionController.getGrantedPermissions().containsAll(permissions)) collect()
                else requestAccess.launch(permissions)
            } catch (_: Exception) { status.text = "Health Connect 暫時無法開啟，請確認權限及版本。" }
        }
    }
    private fun collect() {
        sync.isEnabled = false
        status.text = "正在讀取 Health Connect…"
        lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(this@MainActivity)
                val now = Instant.now()
                val zone = ZoneId.of("Asia/Taipei")
                val today = now.atZone(zone).toLocalDate()
                val days = JSONArray()
                for (index in 6 downTo 0) {
                    val date = today.minusDays(index.toLong())
                    val start = date.atStartOfDay(zone).toInstant()
                    val end = minOf(date.plusDays(1).atStartOfDay(zone).toInstant(), now)
                    if (!end.isAfter(start)) continue
                    val result = client.aggregate(AggregateRequest(
                        metrics = setOf(StepsRecord.COUNT_TOTAL, ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL),
                        timeRangeFilter = TimeRangeFilter.between(start,end)
                    ))
                    val steps = result[StepsRecord.COUNT_TOTAL]
                    val calories = result[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories
                    days.put(JSONObject().put("date",date.toString()).put("steps",steps ?: JSONObject.NULL).put("activeKcal",calories ?: JSONObject.NULL))
                }
                snapshot = JSONObject().put("version",1).put("source","health-connect").put("measuredAt",now.toString()).put("days",days).toString()
                status.text = "已讀取 ${days.length()} 天；未提供的數值將顯示 —。請選擇儲存位置。"
                saveFile.launch("vitalx-activity.json")
            } catch (_: Exception) {
                snapshot = null;sync.isEnabled = true;status.text = "讀取失敗。請確認 Health Connect 權限及 Mi Fitness 已完成同步，再試一次。"
            }
        }
    }
}

class PrivacyActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(TextView(this).apply { text = PRIVACY; textSize = 18f; setPadding(32,48,32,32) })
    }
}
