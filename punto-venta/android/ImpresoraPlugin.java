package mx.palomina.pos;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Imprime con el servicio de Android (HP, Brother y otras) y guarda respaldos. */
@CapacitorPlugin(name = "Impresora")
public class ImpresoraPlugin extends Plugin {

    private WebView hoja; // Se conserva mientras Android prepara la impresión.

    @PluginMethod
    public void imprimir(PluginCall call) {
        final String titulo = call.getString("titulo", "Documento");
        final String html = call.getString("html", "");
        final String pdf = call.getString("pdf", "");
        final PrintAttributes ajustes = opciones(call);
        getActivity().runOnUiThread(() -> {
            try {
                if (pdf != null && !pdf.isEmpty()) {
                    enviar(titulo, new AdaptadorPdf(Base64.decode(pdf, Base64.DEFAULT)), ajustes);
                    call.resolve();
                    return;
                }
                hoja = new WebView(getContext());
                hoja.getSettings().setJavaScriptEnabled(false);
                hoja.getSettings().setAllowFileAccess(false);
                hoja.setWebViewClient(new WebViewClient() {
                    private boolean listo = false;

                    @Override
                    public void onPageFinished(WebView v, String url) {
                        if (listo) return;
                        listo = true;
                        try {
                            enviar(titulo, v.createPrintDocumentAdapter(titulo), ajustes);
                            call.resolve();
                        } catch (Exception e) {
                            call.reject("Este equipo no pudo abrir la impresión.");
                        }
                    }
                });
                hoja.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null);
            } catch (Exception e) {
                call.reject("No se pudo preparar la impresión.");
            }
        });
    }

    private void enviar(String titulo, PrintDocumentAdapter adaptador, PrintAttributes ajustes) {
        PrintManager p = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
        p.print(titulo, adaptador, ajustes);
    }

    private PrintAttributes opciones(PluginCall call) {
        double w = call.getDouble("w", 216.0);
        double h = call.getDouble("h", 279.0);
        String caras = call.getString("duplex", "simplex");
        boolean color = Boolean.TRUE.equals(call.getBoolean("color", true));
        int duplex = "longEdge".equals(caras) ? PrintAttributes.DUPLEX_MODE_LONG_EDGE
            : "shortEdge".equals(caras) ? PrintAttributes.DUPLEX_MODE_SHORT_EDGE
            : PrintAttributes.DUPLEX_MODE_NONE;
        return new PrintAttributes.Builder()
            .setMediaSize(medida(w, h))
            .setColorMode(color ? PrintAttributes.COLOR_MODE_COLOR : PrintAttributes.COLOR_MODE_MONOCHROME)
            .setDuplexMode(duplex)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .build();
    }

    private PrintAttributes.MediaSize medida(double w, double h) {
        double corto = Math.min(w, h), largo = Math.max(w, h);
        PrintAttributes.MediaSize m = null;
        if (corto == 216 && largo == 279) m = PrintAttributes.MediaSize.NA_LETTER;
        else if (corto == 216 && largo == 356) m = PrintAttributes.MediaSize.NA_LEGAL;
        else if (corto == 210 && largo == 297) m = PrintAttributes.MediaSize.ISO_A4;
        if (m != null) return w > h ? m.asLandscape() : m;
        String nombre = Math.round(w) + " x " + Math.round(h) + " mm";
        return new PrintAttributes.MediaSize("pv_" + Math.round(w) + "_" + Math.round(h), nombre,
            (int) Math.round(w / 25.4 * 1000), (int) Math.round(h / 25.4 * 1000));
    }

    @PluginMethod
    public void ajustes(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_PRINT_SETTINGS));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de impresión.");
        }
    }

    @PluginMethod
    public void guardar(PluginCall call) {
        String nombre = call.getString("nombre", "archivo.txt");
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(nombre.endsWith(".json") ? "application/json" : "text/csv");
        i.putExtra(Intent.EXTRA_TITLE, nombre);
        startActivityForResult(call, i, "alGuardar");
    }

    @ActivityCallback
    private void alGuardar(PluginCall call, ActivityResult r) {
        if (call == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) {
            call.reject("No se guardó el archivo.");
            return;
        }
        try (OutputStream s = getContext().getContentResolver().openOutputStream(r.getData().getData())) {
            s.write(call.getString("datos", "").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo guardar el archivo.");
        }
    }

    private static class AdaptadorPdf extends PrintDocumentAdapter {
        private final byte[] datos;

        AdaptadorPdf(byte[] datos) {
            this.datos = datos;
        }

        @Override
        public void onLayout(PrintAttributes a, PrintAttributes b, CancellationSignal c, LayoutResultCallback r, Bundle e) {
            if (c.isCanceled()) {
                r.onLayoutCancelled();
                return;
            }
            r.onLayoutFinished(new PrintDocumentInfo.Builder("documento.pdf")
                .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN).build(), true);
        }

        @Override
        public void onWrite(PageRange[] p, ParcelFileDescriptor d, CancellationSignal c, WriteResultCallback r) {
            try (FileOutputStream s = new FileOutputStream(d.getFileDescriptor())) {
                s.write(datos);
                r.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
            } catch (Exception e) {
                r.onWriteFailed("No se pudo leer el PDF.");
            }
        }
    }
}
