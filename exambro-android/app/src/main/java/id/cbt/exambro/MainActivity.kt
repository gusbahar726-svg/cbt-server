package id.cbt.exambro

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.button.MaterialButton
import com.google.android.material.textfield.TextInputEditText

/**
 * Halaman Awal CBT Exambro Sekolah.
 * - Menyimpan link server sekolah agar siswa cukup mengetik sekali.
 * - Mendukung deep link: exambro://open?url=https://link-ujian.com
 */
class MainActivity : AppCompatActivity() {

    private lateinit var etServerUrl: TextInputEditText
    private lateinit var btnStartExam: MaterialButton

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        etServerUrl = findViewById(R.id.etServerUrl)
        btnStartExam = findViewById(R.id.btnStartExam)

        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val savedUrl = prefs.getString(KEY_SERVER_URL, "") ?: ""
        if (savedUrl.isNotBlank()) {
            etServerUrl.setText(savedUrl)
        }

        // Jika dibuka dari deep link / QR code khusus: exambro://open?url=...
        val deepLinkUrl = extractDeepLinkUrl(intent)
        if (!deepLinkUrl.isNullOrBlank()) {
            etServerUrl.setText(deepLinkUrl)
            launchExam(deepLinkUrl)
            return
        }

        btnStartExam.setOnClickListener {
            val raw = etServerUrl.text?.toString()?.trim() ?: ""
            val normalized = normalizeUrl(raw)
            if (normalized == null) {
                Toast.makeText(
                    this,
                    "Masukkan alamat server ujian yang valid (mis. https://cbt.sekolah.sch.id)",
                    Toast.LENGTH_LONG
                ).show()
                return@setOnClickListener
            }

            prefs.edit().putString(KEY_SERVER_URL, normalized).apply()
            launchExam(normalized)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val deepLinkUrl = extractDeepLinkUrl(intent)
        if (!deepLinkUrl.isNullOrBlank()) {
            etServerUrl.setText(deepLinkUrl)
            launchExam(deepLinkUrl)
        }
    }

    private fun extractDeepLinkUrl(intent: Intent?): String? {
        val data: Uri = intent?.data ?: return null
        if (data.scheme == "exambro" && data.host == "open") {
            return normalizeUrl(data.getQueryParameter("url") ?: "")
        }
        return null
    }

    private fun normalizeUrl(raw: String): String? {
        val trimmed = raw.trim()
        if (trimmed.isBlank()) return null
        val withScheme = when {
            trimmed.startsWith("http://", ignoreCase = true) -> trimmed
            trimmed.startsWith("https://", ignoreCase = true) -> trimmed
            else -> "https://$trimmed"
        }
        return try {
            val uri = Uri.parse(withScheme)
            if (uri.host.isNullOrBlank()) null else withScheme
        } catch (_: Exception) {
            null
        }
    }

    private fun launchExam(url: String) {
        val i = Intent(this, ExamActivity::class.java)
        i.putExtra(ExamActivity.EXTRA_URL, url)
        startActivity(i)
    }

    companion object {
        const val PREFS_NAME = "cbt_exambro_prefs"
        const val KEY_SERVER_URL = "server_url"
    }
}
