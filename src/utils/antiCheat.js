export function isFullscreenActive() {
  return Boolean(
    document.fullscreenElement ||
      document.webkitFullscreenElement ||
      document.mozFullScreenElement ||
      document.msFullscreenElement
  );
}

export async function enterFullscreen() {
  const el = document.documentElement;
  try {
    if (el.requestFullscreen) await el.requestFullscreen();
    else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    else if (el.msRequestFullscreen) await el.msRequestFullscreen();
    return true;
  } catch {
    return false;
  }
}

export async function exitFullscreen() {
  try {
    if (document.exitFullscreen && document.fullscreenElement) await document.exitFullscreen();
    else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
  } catch {
    // ignore
  }
}

export function isExambroBrowser() {
  const ua = (navigator.userAgent || '').toLowerCase();
  return ua.includes('exambro') || ua.includes('seb') || ua.includes('safeexambrowser');
}

/**
 * Attach anti-cheat listeners during an active student exam.
 * Returns a cleanup function.
 */
export function attachAntiCheatListeners({ onViolation, onFullscreenExit }) {
  let lastViolationTs = 0;
  const trigger = (jenis, detail) => {
    const now = Date.now();
    // Debounce 1.5s so one alt-tab doesn't fire both blur + visibilitychange
    if (now - lastViolationTs < 1500) return;
    lastViolationTs = now;
    onViolation(jenis, detail);
  };

  const handleVisibility = () => {
    if (document.hidden) {
      trigger('Pindah Tab / Aplikasi', 'Siswa meninggalkan jendela ujian.');
    }
  };

  const handleBlur = () => {
    if (document.hasFocus && !document.hasFocus()) {
      trigger('Keluar Fokus Layar', 'Jendela browser kehilangan fokus.');
    }
  };

  const handleFullscreenChange = () => {
    if (!isFullscreenActive()) {
      onFullscreenExit?.();
      trigger('Keluar Mode Layar Penuh', 'Siswa keluar dari mode fullscreen.');
    }
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
  };

  const handleCopyCutPaste = (e) => {
    e.preventDefault();
    trigger('Percobaan Copy/Paste', `Aksi ${e.type} diblokir.`);
  };

  const handleKeyDown = (e) => {
    const key = e.key?.toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;

    if (
      key === 'f12' ||
      (ctrl && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
      (ctrl && ['u', 's', 'p', 'c', 'x', 'a'].includes(key))
    ) {
      // Allow typing in text inputs/textareas for Ctrl+A/C/X? Block globally for anti-cheat
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') {
        if (key === 'f12' || (ctrl && ['u', 's', 'p'].includes(key)) || (ctrl && e.shiftKey)) {
          e.preventDefault();
          trigger('Shortcut Terlarang', `Tombol ${e.key} diblokir.`);
        }
        return;
      }
      e.preventDefault();
      trigger('Shortcut Terlarang', `Kombinasi tombol ${ctrl ? 'Ctrl+' : ''}${e.key} diblokir.`);
    }
  };

  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
  document.addEventListener('contextmenu', handleContextMenu);
  document.addEventListener('copy', handleCopyCutPaste);
  document.addEventListener('cut', handleCopyCutPaste);
  document.addEventListener('paste', handleCopyCutPaste);
  document.addEventListener('keydown', handleKeyDown);

  return () => {
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('blur', handleBlur);
    document.removeEventListener('fullscreenchange', handleFullscreenChange);
    document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.removeEventListener('contextmenu', handleContextMenu);
    document.removeEventListener('copy', handleCopyCutPaste);
    document.removeEventListener('cut', handleCopyCutPaste);
    document.removeEventListener('paste', handleCopyCutPaste);
    document.removeEventListener('keydown', handleKeyDown);
  };
}
