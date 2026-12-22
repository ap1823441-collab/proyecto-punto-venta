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
    }
}
