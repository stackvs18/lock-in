package app.lockin;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Local plugin: alarms, notifications and the bits of Android the web app can't reach.
        registerPlugin(LockInPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
