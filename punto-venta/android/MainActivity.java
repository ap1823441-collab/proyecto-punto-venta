package mx.palomina.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(ImpresoraPlugin.class);
        super.onCreate(estado);
        getBridge().getWebView().setWebChromeClient(new SelectorArchivos(getBridge()));
        // «Atrás» vuelve a la pantalla anterior de la app; en la primera, la deja abierta en segundo plano.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                android.webkit.WebView w = getBridge().getWebView();
                if (w.canGoBack()) w.goBack(); else moveTaskToBack(true);
            }
        });
        // Fondo oscuro detrás de la barra de estado y la de navegación.
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF0B1F46));
        getWindow().getDecorView().setBackgroundColor(0xFF0B1F46);
        getWindow().setStatusBarColor(0xFF0B1F46);      // Android 14 o anterior
        getWindow().setNavigationBarColor(0xFF0B1F46);
        for (android.view.ViewParent v = getBridge().getWebView().getParent(); v instanceof android.view.View; v = v.getParent())
            ((android.view.View) v).setBackgroundColor(0xFF0B1F46);  // Android 15 o posterior: se ve el fondo
    }
}
