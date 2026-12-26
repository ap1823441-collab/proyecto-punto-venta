package mx.palomina.pos;

import android.content.ContentResolver;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;
import android.util.Log;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.UUID;

/**
 * Copia a la app cada archivo elegido antes de entregarlo a la pantalla.
 * El acceso que da Android es temporal: si la galería actualiza la foto, deja de poder leerse.
 */
public class SelectorArchivos extends BridgeWebChromeClient {
    private static final long UN_DIA = 24L * 60 * 60 * 1000;
    private final Bridge puente;

    public SelectorArchivos(Bridge b) { super(b); puente = b; }

    @Override
    public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> listo, FileChooserParams p) {
        return super.onShowFileChooser(v, uris -> {
            if (uris == null || uris.length == 0) { listo.onReceiveValue(uris); return; }
            new Thread(() -> {
                Uri[] r = new Uri[uris.length];
                limpia();
                for (int i = 0; i < uris.length; i++) r[i] = copia(uris[i]);
                new Handler(Looper.getMainLooper()).post(() -> listo.onReceiveValue(r));
            }).start();
        }, p);
    }

    private File carpeta() { return new File(puente.getContext().getCacheDir(), "elegidos"); }

    // Si no se puede copiar, se entrega el original: funciona como antes.
    private Uri copia(Uri u) {
        if (u == null) return null;
        File d = new File(carpeta(), UUID.randomUUID().toString());
        try {
            if (!d.mkdirs()) return u;
            File f = new File(d, nombre(u));
            try (InputStream e = puente.getContext().getContentResolver().openInputStream(u); OutputStream s = new FileOutputStream(f)) {
                if (e == null) return u;
                byte[] b = new byte[65536];
                for (int n; (n = e.read(b)) > 0; ) s.write(b, 0, n);
            }
            return FileProvider.getUriForFile(puente.getContext(), puente.getContext().getPackageName() + ".fileprovider", f);
        } catch (Exception x) {
            Log.w("PALOMINA", "No se copió el archivo elegido: " + x.getClass().getSimpleName());
            borra(d);
            return u;
        }
    }

    private String nombre(Uri u) {
        ContentResolver c = puente.getContext().getContentResolver();
        String n = null;
        try (Cursor q = c.query(u, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (q != null && q.moveToFirst()) n = q.getString(0);
        } catch (Exception x) { /* se usa un nombre genérico */ }
        if (n == null) n = u.getLastPathSegment();
        n = n == null ? "archivo" : n.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_");
        if (n.length() > 100) n = n.substring(n.length() - 100);
        if (n.replace(".", "").isEmpty()) n = "archivo";
        String t = c.getType(u), x = t == null ? null : MimeTypeMap.getSingleton().getExtensionFromMimeType(t);
        return x != null && n.lastIndexOf('.') < 1 ? n + "." + x : n;
    }

    private void limpia() {
        File[] L = carpeta().listFiles();
        if (L != null) for (File f : L) if (System.currentTimeMillis() - f.lastModified() > UN_DIA) borra(f);
    }

    private static void borra(File f) {
        File[] L = f.listFiles();
        if (L != null) for (File x : L) borra(x);
        f.delete();
    }
}
