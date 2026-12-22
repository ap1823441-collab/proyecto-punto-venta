package mx.palomina.pos;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle estado) {
        registerPlugin(ImpresoraPlugin.class);
        super.onCreate(estado);
    }
}
