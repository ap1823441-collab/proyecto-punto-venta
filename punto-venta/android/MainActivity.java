package mx.palomina.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(ImpresoraPlugin.class);
        super.onCreate(estado);
        getBridge().getWebView().setWebChromeClient(new SelectorArchivos(getBridge()));
        // Fondo oscuro detrás de la barra de estado y la de navegación.
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF0B1220));
        getWindow().getDecorView().setBackgroundColor(0xFF0B1220);
        getWindow().setStatusBarColor(0xFF0B1220);      // Android 14 o anterior
        getWindow().setNavigationBarColor(0xFF0B1220);
        for (android.view.ViewParent v = getBridge().getWebView().getParent(); v instanceof android.view.View; v = v.getParent())
            ((android.view.View) v).setBackgroundColor(0xFF0B1220);  // Android 15 o posterior: se ve el fondo
    }
}
