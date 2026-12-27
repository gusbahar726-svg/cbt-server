package id.cbt.exambro

import android.annotation.SuppressLint
import android.os.Build
import android.os.Bundle
import android.text.InputType
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.view.WindowManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity

/**
 * Ruang Ujian Terkunci (Kiosk Mode / Anti-Curang):
 * - FLAG_SECURE: blokir screenshot & rekam layar
 * - FLAG_KEEP_SCREEN_ON: layar tidak mati saat ujian
 * - startLockTask(): kunci tombol Home / Recent Apps (Screen Pinning)
 * - Blokir Split Screen / Multi-Window
 * - Custom User-Agent "Exambro-CBT/1.0" agar lolos filter Wajib Exambro di server
 * - Tombol Back diblokir & menu keluar dilindungi PIN Pengawas
 */
class ExamActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private var serverUrl: String = ""
    private var exitPin: String = "2026"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        serverUrl = intent.getStringExtra(EXTRA_URL) ?: ""
        exitPin = getString(R.string.default_exit_pin)

        if (serverUrl.isBlank()) {
            finish()
            return
        }

        // 1. Blokir Screenshot, Rekam Layar, & Layar Mati
        window.setFlags(
            WindowManager.LayoutParams.FLAG_SECURE,
            WindowManager.LayoutParams.FLAG_SECURE
        )
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        webView = WebView(this)
        setContentView(webView)
        enableImmersiveMode()

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        // User-Agent khusus agar dikenali server CBT saat "Wajib Exambro" aktif
        settings.userAgentString = "${settings.userAgentString} Exambro-CBT/1.0"

        webView.setOnLongClickListener { true } // Blokir long-press copy
        webView.isLongClickable = false
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun onReceivedError(
                view: WebView?,
                request: WebResourceRequest?,
                error: WebResourceError?
            ) {
                if (request?.isForMainFrame == true) {
                    showOfflineFallback()
                }
            }
        }

        webView.loadUrl(serverUrl)

        // 2. Kunci Layar (Screen Pinning / Lock Task Mode)
        try {
            startLockTask()
        } catch (_: Exception) {
            Toast.makeText(
                this,
                "Aktifkan Sematkan Layar jika diminta untuk penguncian maksimal.",
                Toast.LENGTH_SHORT
            ).show()
        }

        // 3. Blokir tombol Back — buka menu PIN Pengawas
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                showProctorPinDialog()
            }
        })
    }

    private fun showOfflineFallback() {
        val html = """
            <!doctype html>
            <html lang="id">
            <head>
              <meta name="viewport" content="width=device-width,initial-scale=1">
              <style>
                body { font-family: sans-serif; background:#0f172a; color:#f8fafc;
                       display:flex; align-items:center; justify-content:center;
                       min-height:100vh; margin:0; padding:24px; text-align:center; }
                .card { background:#1e293b; border-radius:20px; padding:28px; max-width:340px; }
                h2 { margin:0 0 8px; font-size:20px; color:#fbbf24; }
                p { font-size:13px; color:#cbd5e1; line-height:1.5; }
                a { display:inline-block; margin-top:16px; padding:12px 24px;
                    background:#2563eb; color:#fff; border-radius:12px;
                    text-decoration:none; font-weight:bold; font-size:14px; }
              </style>
            </head>
            <body>
              <div class="card">
                <h2>Koneksi Terputus</h2>
                <p>Tidak dapat terhubung ke server ujian:<br><strong>$serverUrl</strong><br><br>
                   Pastikan HP terhubung ke internet atau Wi-Fi sekolah.</p>
                <a href="$serverUrl">Coba Hubungkan Ulang</a>
              </div>
            </body>
            </html>
        """.trimIndent()
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
    }

    override fun onMultiWindowModeChanged(isInMultiWindowMode: Boolean) {
        super.onMultiWindowModeChanged(isInMultiWindowMode)
        if (isInMultiWindowMode) {
            Toast.makeText(this, "Split screen dilarang selama ujian!", Toast.LENGTH_LONG).show()
            finish()
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) {
            enableImmersiveMode()
        }
    }

    private fun enableImmersiveMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            window.setDecorFitsSystemWindows(false)
            window.insetsController?.let { controller ->
                controller.hide(WindowInsets.Type.statusBars() or WindowInsets.Type.navigationBars())
                controller.systemBarsBehavior =
                    WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            }
        } else {
            @Suppress("DEPRECATION")
            window.decorView.systemUiVisibility = (
                android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    or android.view.View.SYSTEM_UI_FLAG_FULLSCREEN
                    or android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    or android.view.View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    or android.view.View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                )
        }
    }

    private fun showProctorPinDialog() {
        val input = EditText(this)
        input.hint = "Masukkan PIN Pengawas"
        input.inputType = InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_VARIATION_PASSWORD

        AlertDialog.Builder(this)
            .setTitle("Akses Pengawas")
            .setMessage("Siswa dilarang keluar saat ujian berlangsung. Masukkan PIN pengawas untuk membuka menu.")
            .setView(input)
            .setPositiveButton("Lanjut") { _, _ ->
                if (input.text.toString().trim() == exitPin) {
                    showProctorMenu()
                } else {
                    Toast.makeText(this, "PIN Pengawas salah!", Toast.LENGTH_SHORT).show()
                }
            }
            .setNegativeButton("Kembali Ujian", null)
            .show()
    }

    private fun showProctorMenu() {
        val items = arrayOf("Muat Ulang Halaman", "Ganti Alamat Server", "Keluar Aplikasi")
        AlertDialog.Builder(this)
            .setTitle("Menu Pengawas Exambro")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> webView.reload()
                    1 -> {
                        try { stopLockTask() } catch (_: Exception) {}
                        finish()
                    }
                    2 -> {
                        try { stopLockTask() } catch (_: Exception) {}
                        finishAffinity()
                    }
                }
            }
            .setNegativeButton("Tutup", null)
            .show()
    }

    companion object {
        const val EXTRA_URL = "extra_exam_url"
    }
}
