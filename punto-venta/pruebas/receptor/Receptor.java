package com.whatsapp;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import java.io.InputStream;

/** SOLO PARA PRUEBAS en el Android virtual: ocupa el lugar de WhatsApp y comprueba que el archivo llega completo. No se distribuye. */
public class Receptor extends Activity {
    @Override
    public void onCreate(Bundle b) {
        super.onCreate(b);
        setTitle("Receptor de prueba");
        Intent i = getIntent();
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        int n = 0;
        String ini = "";
        try (InputStream s = getContentResolver().openInputStream(u)) {
            byte[] x = new byte[8192];
            int k;
            while ((k = s.read(x)) > 0) {
                if (n == 0) ini = new String(x, 0, 5, "ISO-8859-1");
                n += k;
            }
        } catch (Exception e) {
            ini = e.getClass().getSimpleName();
        }
        Log.i("RECEPTOR", "accion=" + i.getAction() + " tipo=" + i.getType() + " bytes=" + n + " inicio=" + ini + " texto=" + (i.getStringExtra(Intent.EXTRA_TEXT) != null));
    }
}
