package mx.palomina.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(ImpresoraPlugin.class);
        super.onCreate(estado);
        // Fondo oscuro detrás de la barra de estado y la de navegación.
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(0xFF070D1F));
        getWindow().getDecorView().setBackgroundColor(0xFF070D1F);
        getWindow().setStatusBarColor(0xFF070D1F);      // Android 14 o anterior
        getWindow().setNavigationBarColor(0xFF070D1F);
        for (android.view.ViewParent v = getBridge().getWebView().getParent(); v instanceof android.view.View; v = v.getParent())
            ((android.view.View) v).setBackgroundColor(0xFF070D1F);  // Android 15 o posterior: se ve el fondo
    }
}
