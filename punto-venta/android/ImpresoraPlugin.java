package mx.palomina.pos;

import android.Manifest;
import android.app.Activity;
import android.app.PendingIntent;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintDocumentInfo;
import android.print.PrintManager;
import android.provider.Settings;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.ConnectException;
import java.net.DatagramPacket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.MulticastSocket;
import java.net.NetworkInterface;
import java.net.NoRouteToHostException;
import java.net.Socket;
import java.net.SocketException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.cert.Certificate;
import java.security.cert.CertificateException;
import java.security.cert.X509Certificate;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLException;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.TrustManager;
import javax.net.ssl.X509TrustManager;
import org.json.JSONObject;

/** Funciones del celular que usa el centro de impresión: red, Bluetooth, USB, impresión del sistema, archivos y compartir. */
@CapacitorPlugin(name = "Impresora", permissions = { @Permission(alias = "bt", strings = { Manifest.permission.BLUETOOTH_CONNECT }) })
public class ImpresoraPlugin extends Plugin {

    private static final UUID SERIE = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final String CAMBIO = "La identidad de esta impresora cambió. Si es la misma, quítala y agrégala otra vez.";
    private static final String PERMISO_USB = "mx.palomina.pos.USB";
    private final ExecutorService hilos = Executors.newCachedThreadPool();
    private File porGuardar;

    private interface Tarea {
        JSObject correr() throws Exception;
    }

    /** Ejecuta fuera de la pantalla y traduce los errores a mensajes entendibles. */
    private void enHilo(PluginCall call, Tarea t) {
        hilos.execute(() -> {
            try {
                call.resolve(t.correr());
            } catch (SocketTimeoutException e) {
                call.reject("La impresora no respondió a tiempo.");
            } catch (ConnectException e) {
                call.reject("La conexión fue rechazada o el equipo no respondió.");
            } catch (NoRouteToHostException e) {
                call.reject("El equipo no respondió: no está en esta red.");
            } catch (SocketException e) {
                call.reject("La impresora cerró la conexión.");
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "No se pudo completar." : e.getMessage());
            }
        });
    }

    private static JSObject datos(byte[] b) {
        return new JSObject().put("datos", Base64.encodeToString(b, Base64.NO_WRAP));
    }

    private static byte[] bytes(PluginCall call, String k) {
        return Base64.decode(call.getString(k, ""), Base64.DEFAULT);
    }

    // ---------- Red ----------
    /** Solo se permite hablar con equipos de la red local. */
    private static InetAddress local(String host) throws IOException {
        if (host == null || !host.matches("\\d{1,3}(\\.\\d{1,3}){3}")) throw new IOException("Escribe la dirección así: 192.168.1.50");
        InetAddress a = InetAddress.getByName(host);
        if (!a.isSiteLocalAddress() && !a.isLinkLocalAddress()) throw new IOException("La impresora debe estar en tu red local.");
        return a;
    }

    /** Red WiFi o de cable. Si el celular está usando datos móviles, la impresora solo se alcanza por aquí. */
    private Network redLocal() {
        try {
            ConnectivityManager m = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
            if (esLocal(m, m.getActiveNetwork())) return null; // ya es la que se usa
            for (Network n : m.getAllNetworks()) if (esLocal(m, n)) return n;
        } catch (Exception e) {
            // Se usa la conexión normal.
        }
        return null;
    }

    private static boolean esLocal(ConnectivityManager m, Network n) {
        NetworkCapabilities c = n == null ? null : m.getNetworkCapabilities(n);
        return c != null && (c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || c.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET));
    }

    private Socket enchufe() throws IOException {
        Network n = redLocal();
        return n == null ? new Socket() : n.getSocketFactory().createSocket();
    }

    private static String huella(Certificate c) throws Exception {
        StringBuilder b = new StringBuilder();
        for (byte x : MessageDigest.getInstance("SHA-256").digest(c.getEncoded())) b.append(String.format("%02x", x));
        return b.toString();
    }

    /**
     * Las impresoras traen un certificado propio que ninguna autoridad firma. Se guarda su huella la primera vez y después se exige la misma.
     * Solo se usa con direcciones de la red local, y nada se manda antes de comprobarla.
     */
    private static SSLSocket proteger(Socket base, String host, int puerto, String esperada) throws Exception {
        SSLContext x = SSLContext.getInstance("TLS");
        x.init(null, new TrustManager[] { new X509TrustManager() {
            @Override
            public void checkClientTrusted(X509Certificate[] c, String t) throws CertificateException {
                throw new CertificateException("No se usa.");
            }

            @Override
            public void checkServerTrusted(X509Certificate[] c, String t) throws CertificateException {
                try {
                    if (c == null || c.length == 0 || (!esperada.isEmpty() && !esperada.equals(huella(c[0])))) throw new CertificateException(CAMBIO);
                } catch (CertificateException e) {
                    throw e;
                } catch (Exception e) {
                    throw new CertificateException(e);
                }
            }

            @Override
            public X509Certificate[] getAcceptedIssuers() {
                return new X509Certificate[0];
            }
        } }, null);
        SSLSocket s = (SSLSocket) x.getSocketFactory().createSocket(base, host, puerto, true);
        try {
            s.startHandshake();
        } catch (SSLException e) {
            for (Throwable t = e; t != null; t = t.getCause()) if (CAMBIO.equals(t.getMessage())) throw new IOException(CAMBIO);
            throw new IOException("La impresora no aceptó la conexión protegida.");
        }
        return s;
    }

    @PluginMethod
    public void ipp(PluginCall call) {
        enHilo(call, () -> {
            String uri = call.getString("uri", "");
            boolean tls = uri.startsWith("ipps:");
            URI u = new URI(uri.replaceFirst("^ipps?:", "http:"));
            byte[] cuerpo = bytes(call, "datos");
            String ruta = u.getRawPath() == null || u.getRawPath().isEmpty() ? "/" : u.getRawPath();
            int puerto = u.getPort() < 0 ? 631 : u.getPort();
            int espera = Math.min(120000, call.getInt("ms", 15000));
            try (Socket base = enchufe()) {
                base.connect(new InetSocketAddress(local(u.getHost()), puerto), 5000);
                base.setSoTimeout(Math.min(espera, 15000));
                Socket s = tls ? proteger(base, u.getHost(), puerto, call.getString("huella", "")) : base;
                s.setSoTimeout(espera);
                OutputStream o = s.getOutputStream();
                o.write(("POST " + ruta + " HTTP/1.1\r\nHost: " + u.getHost() + ":" + puerto + "\r\nContent-Type: application/ipp\r\nContent-Length: "
                    + cuerpo.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
                o.write(cuerpo);
                o.flush();
                JSObject r = datos(respuesta(new BufferedInputStream(s.getInputStream())));
                if (tls) r.put("huella", huella(((SSLSocket) s).getSession().getPeerCertificates()[0]));
                return r;
            }
        });
    }

    private static String linea(InputStream i) throws IOException {
        StringBuilder b = new StringBuilder();
        int c;
        while ((c = i.read()) >= 0 && c != '\n') {
            if (c != '\r') b.append((char) c);
            if (b.length() > 8000) throw new IOException("Respuesta no válida.");
        }
        if (c < 0 && b.length() == 0) throw new IOException("La impresora cerró la conexión.");
        return b.toString();
    }

    private static void copiar(InputStream i, ByteArrayOutputStream o, long n) throws IOException {
        byte[] b = new byte[8192];
        while (n != 0) {
            int r = i.read(b, 0, n < 0 ? b.length : (int) Math.min(b.length, n));
            if (r < 0) {
                if (n < 0) return;
                throw new IOException("Respuesta incompleta de la impresora.");
            }
            o.write(b, 0, r);
            if (o.size() > 4000000) throw new IOException("Respuesta demasiado grande.");
            if (n > 0) n -= r;
        }
    }

    private static byte[] respuesta(InputStream i) throws IOException {
        int estado;
        long largo;
        boolean partes;
        do {
            String[] p = linea(i).split(" ");
            if (p.length < 2 || !p[0].startsWith("HTTP/")) throw new IOException("El equipo no contestó como impresora.");
            estado = Integer.parseInt(p[1]);
            largo = -1;
            partes = false;
            String l;
            while (!(l = linea2(i)).isEmpty()) {
                String m = l.toLowerCase();
                if (m.startsWith("content-length:")) largo = Long.parseLong(m.substring(15).trim());
                if (m.startsWith("transfer-encoding:") && m.contains("chunked")) partes = true;
            }
        } while (estado == 100);
        if (estado == 426) throw new IOException("La impresora pide una conexión protegida.");
        if (estado == 401 || estado == 403) throw new IOException("La impresora pide contraseña. Usa la ventana de impresión o quita la contraseña en la impresora.");
        if (estado != 200) throw new IOException("La impresora respondió con el código " + estado + ".");
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        if (partes) {
            int n;
            while ((n = Integer.parseInt(linea(i).split(";")[0].trim(), 16)) > 0) {
                copiar(i, o, n);
                linea2(i);
            }
        } else copiar(i, o, largo);
        return o.toByteArray();
    }

    private static String linea2(InputStream i) throws IOException {
        StringBuilder b = new StringBuilder();
        int c;
        while ((c = i.read()) >= 0 && c != '\n') if (c != '\r') b.append((char) c);
        return b.toString();
    }

    /** Lee lo que conteste durante un momento; una impresora puede no contestar nada. */
    private static byte[] escuchar(Socket s) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        s.setSoTimeout(1200);
        byte[] b = new byte[64];
        try {
            int n;
            while (o.size() < 64 && (n = s.getInputStream().read(b)) > 0) {
                o.write(b, 0, n);
                s.setSoTimeout(250);
            }
        } catch (SocketTimeoutException e) {
            // Sin más respuesta.
        }
        return o.toByteArray();
    }

    @PluginMethod
    public void tcp(PluginCall call) {
        enHilo(call, () -> {
            try (Socket s = enchufe()) {
                s.connect(new InetSocketAddress(local(call.getString("host")), call.getInt("puerto", 9100)), 5000);
                OutputStream o = s.getOutputStream();
                o.write(bytes(call, "datos"));
                o.flush();
                if (Boolean.TRUE.equals(call.getBoolean("leer", false))) return datos(escuchar(s));
                s.shutdownOutput();
                Thread.sleep(300);
                return datos(new byte[0]);
            }
        });
    }

    /** Android puede dar varias direcciones. Se elige la IPv4 aunque la primera sea IPv6. */
    private static String direccion4(NsdServiceInfo s) {
        ArrayList<InetAddress> l = new ArrayList<>();
        if (Build.VERSION.SDK_INT >= 34) l.addAll(s.getHostAddresses());
        else if (s.getHost() != null) l.add(s.getHost());
        for (InetAddress a : l) if (a instanceof Inet4Address) return a.getHostAddress();
        return null; // La búsqueda directa por Bonjour la completa.
    }

    /** Tarjetas de red de este equipo con dirección local. No incluye los datos móviles. */
    private static ArrayList<InterfaceAddress> tarjetas(ArrayList<NetworkInterface> de) throws IOException {
        ArrayList<InterfaceAddress> l = new ArrayList<>();
        java.util.Enumeration<NetworkInterface> e = NetworkInterface.getNetworkInterfaces();
        while (e != null && e.hasMoreElements()) {
            NetworkInterface n = e.nextElement();
            if (!n.isUp() || n.isLoopback() || n.isPointToPoint() || n.getName().startsWith("rmnet")) continue;
            for (InterfaceAddress a : n.getInterfaceAddresses())
                if (a.getAddress() instanceof Inet4Address && (a.getAddress().isSiteLocalAddress() || a.getAddress().isLinkLocalAddress())) {
                    l.add(a);
                    de.add(n);
                }
        }
        return l;
    }

    /** Pregunta por UDP y junta lo que contesten. Solo mDNS, SNMP y WSD, y solo dentro de la red local. */
    @PluginMethod
    public void udp(PluginCall call) {
        enHilo(call, () -> {
            int puerto = call.getInt("puerto", 0), ms = Math.min(8000, call.getInt("ms", 3000));
            String grupo = puerto == 5353 ? "224.0.0.251" : puerto == 3702 ? "239.255.255.250" : puerto == 161 ? "" : null;
            byte[] b = bytes(call, "datos");
            java.util.List<Object> destinos = call.getArray("destinos").toList();
            if (grupo == null || b.length > 4000) throw new IOException("Búsqueda no permitida.");
            boolean solo = destinos.size() == 1 && !"difusion".equals(destinos.get(0)) && !grupo.equals(destinos.get(0));
            ArrayList<NetworkInterface> de = new ArrayList<>();
            ArrayList<InterfaceAddress> redes = solo ? new ArrayList<>() : tarjetas(de);
            Network wifi = redLocal();
            JSArray r = new JSArray();
            ArrayList<Thread> l = new ArrayList<>();
            for (int k = 0; k < (solo ? 1 : redes.size()); k++) {
                InterfaceAddress i = solo ? null : redes.get(k);
                NetworkInterface tarjeta = solo ? null : de.get(k);
                Thread t = new Thread(() -> {
                    try (MulticastSocket s = new MulticastSocket(i == null ? null : new InetSocketAddress(i.getAddress(), 0))) {
                        if (!s.isBound()) s.bind(new InetSocketAddress(0));
                        if (wifi != null) wifi.bindSocket(s);
                        s.setBroadcast(true);
                        if (tarjeta != null) s.setNetworkInterface(tarjeta);
                        s.setTimeToLive(puerto == 5353 ? 255 : 2);
                        long ini = System.currentTimeMillis();
                        byte[] m = new byte[65000];
                        int veces = 0;
                        for (long ya = -1; (ya = System.currentTimeMillis() - ini) < ms; ) {
                            if (veces == 0 || (veces == 1 && ya > 900)) {
                                for (Object d : destinos) {
                                    InetAddress a = "difusion".equals(d) ? i.getBroadcast() : grupo.equals(d) ? InetAddress.getByName(grupo) : local((String) d);
                                    if (a != null) s.send(new DatagramPacket(b, b.length, a, puerto));
                                }
                                veces++;
                            }
                            s.setSoTimeout(300);
                            DatagramPacket p = new DatagramPacket(m, m.length);
                            try {
                                s.receive(p);
                            } catch (SocketTimeoutException e) {
                                continue;
                            }
                            InetAddress q = p.getAddress();
                            if (!q.isSiteLocalAddress() && !q.isLinkLocalAddress()) continue;
                            synchronized (r) {
                                if (r.length() < 400) r.put(datos(java.util.Arrays.copyOf(m, p.getLength())).put("host", q.getHostAddress()));
                            }
                            if (solo) return;
                        }
                    } catch (Exception e) {
                        // Esa tarjeta de red no lo permite; siguen las demás.
                    }
                });
                t.start();
                l.add(t);
            }
            for (Thread t : l) t.join(ms + 1500L);
            synchronized (r) {
                return new JSObject().put("lista", r);
            }
        });
    }

    /** Revisa puertos de impresión en un equipo, o en los 254 vecinos de esta red cuando la persona lo pide. */
    @PluginMethod
    public void barrer(PluginCall call) {
        enHilo(call, () -> {
            String uno = call.getString("host");
            int ms = Math.min(3000, call.getInt("ms", 600));
            ArrayList<Integer> puertos = new ArrayList<>();
            for (Object x : call.getArray("puertos").toList()) {
                int p = ((Number) x).intValue();
                if (p > 0 && p < 65536 && puertos.size() < 6) puertos.add(p);
                if (uno == null && p != 631 && p != 9100 && p != 515) throw new IOException("Búsqueda no permitida.");
            }
            ArrayList<InetAddress> hosts = new ArrayList<>();
            if (uno != null) hosts.add(local(uno));
            else for (InterfaceAddress a : tarjetas(new ArrayList<>())) {
                String yo = a.getAddress().getHostAddress(), base = yo.substring(0, yo.lastIndexOf('.') + 1);
                for (int k = 1; k < 255 && hosts.size() < 762; k++) if (!yo.equals(base + k)) hosts.add(InetAddress.getByName(base + k));
            }
            JSArray r = new JSArray();
            ExecutorService x = Executors.newFixedThreadPool(Math.max(1, Math.min(64, hosts.size() * puertos.size())));
            for (InetAddress h : hosts) for (int p : puertos) x.execute(() -> {
                try (Socket s = enchufe()) {
                    s.connect(new InetSocketAddress(h, p), ms);
                    synchronized (r) {
                        r.put(new JSObject().put("host", h.getHostAddress()).put("puerto", p));
                    }
                } catch (Exception e) {
                    // Cerrado o sin equipo.
                }
            });
            x.shutdown();
            x.awaitTermination(40, TimeUnit.SECONDS);
            x.shutdownNow();
            synchronized (r) {
                return new JSObject().put("lista", new JSArray(r.toString()));
            }
        });
    }

    @PluginMethod
    public void buscar(PluginCall call) {
        NsdManager nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
        Handler h = new Handler(Looper.getMainLooper());
        Map<String, JSObject> hay = new LinkedHashMap<>(); // cada servicio de cada equipo
        ArrayDeque<NsdServiceInfo> cola = new ArrayDeque<>();
        ArrayList<NsdManager.DiscoveryListener> oyentes = new ArrayList<>();
        boolean[] ocupado = { false };
        Runnable[] sigue = new Runnable[1];
        sigue[0] = () -> {
            NsdServiceInfo x;
            if (ocupado[0] || (x = cola.poll()) == null) return;
            ocupado[0] = true;
            nsd.resolveService(x, new NsdManager.ResolveListener() {
                @Override
                public void onResolveFailed(NsdServiceInfo s, int e) {
                    h.post(() -> {
                        ocupado[0] = false;
                        sigue[0].run();
                    });
                }

                @Override
                public void onServiceResolved(NsdServiceInfo s) {
                    h.post(() -> {
                        ocupado[0] = false;
                        String ip = direccion4(s), t = s.getServiceType();
                        String proto = t.contains("_ipps.") ? "ipps" : t.contains("_ipp.") ? "ipp" : t.contains("_pdl") ? "9100" : "lpd";
                        if (ip != null) {
                            JSObject x = new JSObject();
                            for (Map.Entry<String, byte[]> a : s.getAttributes().entrySet())
                                if (a.getValue() != null) x.put(a.getKey().toLowerCase(java.util.Locale.ROOT), new String(a.getValue(), StandardCharsets.UTF_8));
                            hay.put(ip + proto + s.getPort(), new JSObject().put("host", ip).put("puerto", s.getPort()).put("proto", proto).put("nombre", s.getServiceName()).put("red", "").put("txt", x));
                        }
                        sigue[0].run();
                    });
                }
            });
        };
        for (String tipo : new String[] { "_ipp._tcp", "_ipps._tcp", "_pdl-datastream._tcp", "_printer._tcp" }) {
            NsdManager.DiscoveryListener o = new NsdManager.DiscoveryListener() {
                @Override
                public void onStartDiscoveryFailed(String t, int e) {}

                @Override
                public void onStopDiscoveryFailed(String t, int e) {}

                @Override
                public void onDiscoveryStarted(String t) {}

                @Override
                public void onDiscoveryStopped(String t) {}

                @Override
                public void onServiceFound(NsdServiceInfo s) {
                    h.post(() -> {
                        cola.add(s);
                        sigue[0].run();
                    });
                }

                @Override
                public void onServiceLost(NsdServiceInfo s) {}
            };
            try {
                nsd.discoverServices(tipo, NsdManager.PROTOCOL_DNS_SD, o);
                oyentes.add(o);
            } catch (Exception e) {
                // Se intenta con el otro tipo.
            }
        }
        h.postDelayed(() -> {
            for (NsdManager.DiscoveryListener o : oyentes) {
                try {
                    nsd.stopServiceDiscovery(o);
                } catch (Exception e) {
                    // Ya estaba detenida.
                }
            }
            JSArray l = new JSArray();
            for (JSObject x : hay.values()) l.put(x);
            call.resolve(new JSObject().put("lista", l));
        }, call.getInt("ms", 5000));
    }

    // ---------- Bluetooth ----------
    private boolean pedirBt(PluginCall call) {
        if (Build.VERSION.SDK_INT < 31 || getPermissionState("bt") == PermissionState.GRANTED) return false;
        requestPermissionForAlias("bt", call, "btListo");
        return true;
    }

    @PermissionCallback
    private void btListo(PluginCall call) {
        if (getPermissionState("bt") != PermissionState.GRANTED) call.reject("Para usar impresoras Bluetooth, permite «Dispositivos cercanos».");
        else if (call.getMethodName().equals("btLista")) btLista(call);
        else btEnviar(call);
    }

    private BluetoothAdapter adaptador() throws IOException {
        BluetoothManager m = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter a = m == null ? null : m.getAdapter();
        if (a == null) throw new IOException("Este equipo no tiene Bluetooth.");
        if (!a.isEnabled()) throw new IOException("Enciende el Bluetooth y vuelve a intentar.");
        return a;
    }

    @PluginMethod
    @android.annotation.SuppressLint("MissingPermission")
    public void btLista(PluginCall call) {
        if (pedirBt(call)) return;
        enHilo(call, () -> {
            JSArray l = new JSArray();
            for (BluetoothDevice d : adaptador().getBondedDevices()) l.put(new JSObject().put("id", d.getAddress()).put("nombre", d.getName() == null ? d.getAddress() : d.getName()));
            return new JSObject().put("lista", l);
        });
    }

    @PluginMethod
    @android.annotation.SuppressLint("MissingPermission")
    public void btEnviar(PluginCall call) {
        if (pedirBt(call)) return;
        enHilo(call, () -> {
            BluetoothDevice d = adaptador().getRemoteDevice(call.getString("mac", ""));
            try (BluetoothSocket s = d.createRfcommSocketToServiceRecord(SERIE)) {
                try {
                    s.connect();
                } catch (IOException e) {
                    throw new IOException("No se pudo conectar por Bluetooth. Revisa que esté encendida, cerca y emparejada.");
                }
                byte[] b = bytes(call, "datos");
                OutputStream o = s.getOutputStream();
                for (int i = 0; i < b.length; i += 1024) o.write(b, i, Math.min(1024, b.length - i));
                o.flush();
                ByteArrayOutputStream r = new ByteArrayOutputStream();
                long fin = System.currentTimeMillis() + (Boolean.TRUE.equals(call.getBoolean("leer", false)) ? 1500 : 0);
                while (System.currentTimeMillis() < fin && r.size() < 3) {
                    if (s.getInputStream().available() > 0) r.write(s.getInputStream().read());
                    else Thread.sleep(40);
                }
                // Cerrar de inmediato corta el ticket: se espera según el tamaño enviado.
                if (b.length > 100) Thread.sleep(500 + b.length / 20);
                return datos(r.toByteArray());
            }
        });
    }

    // ---------- USB ----------
    private static UsbInterface deImpresora(UsbDevice d) {
        for (int i = 0; i < d.getInterfaceCount(); i++) if (d.getInterface(i).getInterfaceClass() == UsbConstants.USB_CLASS_PRINTER) return d.getInterface(i);
        return null;
    }

    @PluginMethod
    public void usbLista(PluginCall call) {
        UsbManager m = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        JSArray l = new JSArray();
        for (UsbDevice d : m.getDeviceList().values()) if (deImpresora(d) != null) l.put(
            new JSObject().put("id", d.getVendorId() + ":" + d.getProductId()).put("nombre", d.getProductName() == null ? "Impresora USB" : d.getProductName())
        );
        call.resolve(new JSObject().put("lista", l));
    }

    @PluginMethod
    public void usbEnviar(PluginCall call) {
        UsbManager m = (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
        UsbDevice d = null;
        for (UsbDevice x : m.getDeviceList().values()) if ((x.getVendorId() + ":" + x.getProductId()).equals(call.getString("id"))) d = x;
        if (d == null || deImpresora(d) == null) {
            call.reject("La impresora USB no está conectada.");
            return;
        }
        final UsbDevice dev = d;
        if (m.hasPermission(dev)) {
            enHilo(call, () -> usb(m, dev, call));
            return;
        }
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                c.unregisterReceiver(this);
                if (m.hasPermission(dev)) enHilo(call, () -> usb(m, dev, call));
                else call.reject("No diste permiso para usar la impresora USB.");
            }
        };
        ContextCompat.registerReceiver(getContext(), r, new IntentFilter(PERMISO_USB), ContextCompat.RECEIVER_NOT_EXPORTED);
        m.requestPermission(dev, PendingIntent.getBroadcast(getContext(), 0, new Intent(PERMISO_USB).setPackage(getContext().getPackageName()),
            Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0));
    }

    private JSObject usb(UsbManager m, UsbDevice d, PluginCall call) throws Exception {
        UsbInterface f = deImpresora(d);
        UsbEndpoint sale = null, entra = null;
        for (int i = 0; i < f.getEndpointCount(); i++) {
            UsbEndpoint e = f.getEndpoint(i);
            if (e.getType() != UsbConstants.USB_ENDPOINT_XFER_BULK) continue;
            if (e.getDirection() == UsbConstants.USB_DIR_OUT) sale = e;
            else entra = e;
        }
        UsbDeviceConnection c = m.openDevice(d);
        if (c == null || sale == null || !c.claimInterface(f, true)) throw new IOException("No se pudo abrir la impresora USB.");
        try {
            byte[] b = bytes(call, "datos");
            for (int i = 0; i < b.length; ) {
                int n = c.bulkTransfer(sale, b, i, Math.min(4096, b.length - i), 10000);
                if (n <= 0) throw new IOException("La impresora USB dejó de recibir datos. Revisa el papel y la tapa.");
                i += n;
            }
            byte[] r = new byte[64];
            int n = entra != null && Boolean.TRUE.equals(call.getBoolean("leer", false)) ? c.bulkTransfer(entra, r, r.length, 1200) : 0;
            return datos(java.util.Arrays.copyOf(r, Math.max(0, n)));
        } finally {
            c.releaseInterface(f);
            c.close();
        }
    }

    // ---------- Impresión del sistema ----------
    @PluginMethod
    public void imprimir(PluginCall call) {
        byte[] pdf = bytes(call, "pdf");
        String titulo = call.getString("titulo", "Documento");
        PrintAttributes a = opciones(call);
        getActivity().runOnUiThread(() -> {
            try {
                ((PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE)).print(titulo, new AdaptadorPdf(pdf, titulo), a);
                call.resolve();
            } catch (Exception e) {
                call.reject("Este equipo no pudo abrir la ventana de impresión.");
            }
        });
    }

    private PrintAttributes opciones(PluginCall call) {
        double w = call.getDouble("w", 216.0), h = call.getDouble("h", 279.0);
        String caras = call.getString("duplex", "simplex");
        return new PrintAttributes.Builder()
            .setMediaSize(medida(w, h, Boolean.TRUE.equals(call.getBoolean("rollo", false))))
            .setColorMode(Boolean.TRUE.equals(call.getBoolean("color", true)) ? PrintAttributes.COLOR_MODE_COLOR : PrintAttributes.COLOR_MODE_MONOCHROME)
            .setDuplexMode("longEdge".equals(caras) ? PrintAttributes.DUPLEX_MODE_LONG_EDGE : "shortEdge".equals(caras) ? PrintAttributes.DUPLEX_MODE_SHORT_EDGE : PrintAttributes.DUPLEX_MODE_NONE)
            .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
            .build();
    }

    private PrintAttributes.MediaSize medida(double w, double h, boolean rollo) {
        if (rollo && h <= w) h = w + 1; // Android gira la hoja si es más ancha que alta.
        double corto = Math.min(w, h), largo = Math.max(w, h);
        PrintAttributes.MediaSize m = null;
        if (corto == 216 && largo == 279) m = PrintAttributes.MediaSize.NA_LETTER;
        else if (corto == 216 && largo == 356) m = PrintAttributes.MediaSize.NA_LEGAL;
        else if (corto == 210 && largo == 297) m = PrintAttributes.MediaSize.ISO_A4;
        else if (corto == 102 && largo == 152) m = PrintAttributes.MediaSize.NA_INDEX_4X6;
        if (m != null) return w > h ? m.asLandscape() : m;
        return new PrintAttributes.MediaSize("pv_" + Math.round(w) + "_" + Math.round(h), Math.round(w) + " x " + Math.round(h) + " mm",
            (int) Math.round(w / 25.4 * 1000), (int) Math.round(h / 25.4 * 1000));
    }

    @PluginMethod
    public void ajustes(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_PRINT_SETTINGS));
            call.resolve();
        } catch (Exception e) {
            call.reject("Abre Ajustes del celular y busca «Impresión».");
        }
    }

    // ---------- Compartir y guardar ----------
    private boolean instalada(String p) {
        try {
            getContext().getPackageManager().getPackageInfo(p, 0);
            return true;
        } catch (PackageManager.NameNotFoundException e) {
            return false;
        }
    }

    @PluginMethod
    public void apps(PluginCall call) {
        JSArray l = new JSArray();
        for (String p : new String[] { "com.whatsapp", "com.whatsapp.w4b" }) if (instalada(p)) l.put(p);
        call.resolve(new JSObject().put("lista", l));
    }

    private static String limpio(String n) {
        String x = new File(n).getName().replaceAll("[^\\p{L}\\p{N}._ ()-]", "_");
        return x.isEmpty() || x.startsWith(".") ? "documento" + x : x;
    }

    /** Usa la función oficial de Android para compartir. WhatsApp muestra sus contactos y la persona confirma el envío. */
    @PluginMethod
    public void compartir(PluginCall call) {
        enHilo(call, () -> {
            File dir = new File(getContext().getCacheDir(), "compartir");
            dir.mkdirs();
            File[] viejos = dir.listFiles();
            if (viejos != null) for (File f : viejos) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
            ArrayList<Uri> uris = new ArrayList<>();
            String mime = "";
            for (Object x : call.getArray("archivos").toList()) {
                JSONObject a = (JSONObject) x;
                File f = new File(dir, limpio(a.getString("nombre")));
                try (FileOutputStream o = new FileOutputStream(f)) {
                    o.write(Base64.decode(a.getString("datos"), Base64.DEFAULT));
                }
                uris.add(FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f));
                mime = mime.isEmpty() || mime.equals(a.getString("mime")) ? a.getString("mime") : "*/*";
            }
            if (uris.isEmpty()) throw new IOException("No hay archivo para enviar.");
            Intent i = new Intent(uris.size() > 1 ? Intent.ACTION_SEND_MULTIPLE : Intent.ACTION_SEND).setType(mime);
            if (uris.size() > 1) i.putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
            else i.putExtra(Intent.EXTRA_STREAM, uris.get(0));
            String texto = call.getString("texto", "");
            if (!texto.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, texto);
            ClipData c = ClipData.newRawUri("", uris.get(0));
            for (int k = 1; k < uris.size(); k++) c.addItem(new ClipData.Item(uris.get(k)));
            i.setClipData(c);
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            String app = call.getString("app", "");
            if (!"com.whatsapp".equals(app) && !"com.whatsapp.w4b".equals(app)) app = instalada("com.whatsapp") ? "com.whatsapp" : "com.whatsapp.w4b";
            boolean hay = instalada(app);
            if (hay) i.setPackage(app);
            Intent abrir = hay ? i : Intent.createChooser(i, "Enviar documento");
            getActivity().startActivity(abrir);
            return new JSObject().put("whatsapp", hay);
        });
    }

    /** Dictado con el reconocedor de voz que trae el teléfono. La app no graba ni guarda audio. */
    @PluginMethod
    public void dictar(PluginCall call) {
        Intent i = new Intent(android.speech.RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE_MODEL, android.speech.RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(android.speech.RecognizerIntent.EXTRA_LANGUAGE, "es-MX");
        i.putExtra(android.speech.RecognizerIntent.EXTRA_PROMPT, call.getString("titulo", "Di el producto"));
        try {
            startActivityForResult(call, i, "alDictar");
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("Este teléfono no tiene dictado. Usa el micrófono de tu teclado.");
        }
    }

    @ActivityCallback
    private void alDictar(PluginCall call, ActivityResult r) {
        if (call == null) return;
        java.util.ArrayList<String> l = r.getData() == null ? null : r.getData().getStringArrayListExtra(android.speech.RecognizerIntent.EXTRA_RESULTS);
        JSObject o = new JSObject();
        o.put("texto", r.getResultCode() == Activity.RESULT_OK && l != null && !l.isEmpty() ? l.get(0) : "");
        call.resolve(o);
    }

    @PluginMethod
    public void guardar(PluginCall call) {
        String nombre = limpio(call.getString("nombre", "archivo.txt"));
        try {
            // El contenido va a un archivo temporal: Android falla si se conserva un dato grande al abrir otra ventana.
            porGuardar = File.createTempFile("guardar", null, getContext().getCacheDir());
            try (FileOutputStream o = new FileOutputStream(porGuardar)) {
                o.write(bytes(call, "b64"));
            }
            call.getData().remove("b64");
        } catch (Exception e) {
            call.reject("No hay espacio para preparar el archivo.");
            return;
        }
        String ext = nombre.substring(nombre.lastIndexOf('.') + 1);
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType("pdf".equals(ext) ? "application/pdf" : "jpg".equals(ext) ? "image/jpeg" : "json".equals(ext) ? "application/json" : "text/csv");
        i.putExtra(Intent.EXTRA_TITLE, nombre);
        startActivityForResult(call, i, "alGuardar");
    }

    @ActivityCallback
    private void alGuardar(PluginCall call, ActivityResult r) {
        if (call == null) return;
        File f = porGuardar;
        porGuardar = null;
        if (f == null || r.getResultCode() != Activity.RESULT_OK || r.getData() == null || r.getData().getData() == null) {
            if (f != null) f.delete();
            call.reject("No se guardó el archivo.");
            return;
        }
        try (InputStream e = new FileInputStream(f); OutputStream s = getContext().getContentResolver().openOutputStream(r.getData().getData())) {
            byte[] b = new byte[65536];
            int n;
            while ((n = e.read(b)) > 0) s.write(b, 0, n);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudo guardar el archivo.");
        } finally {
            f.delete();
        }
    }

    private static class AdaptadorPdf extends PrintDocumentAdapter {

        private final byte[] pdf;
        private final String titulo;

        AdaptadorPdf(byte[] pdf, String titulo) {
            this.pdf = pdf;
            this.titulo = titulo;
        }

        @Override
        public void onLayout(PrintAttributes a, PrintAttributes b, CancellationSignal c, LayoutResultCallback r, Bundle e) {
            if (c.isCanceled()) r.onLayoutCancelled();
            else r.onLayoutFinished(new PrintDocumentInfo.Builder(titulo + ".pdf").setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
                .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN).build(), !b.equals(a));
        }

        @Override
        public void onWrite(PageRange[] p, ParcelFileDescriptor d, CancellationSignal c, WriteResultCallback r) {
            try (FileOutputStream s = new FileOutputStream(d.getFileDescriptor())) {
                s.write(pdf);
                r.onWriteFinished(new PageRange[] { PageRange.ALL_PAGES });
            } catch (Exception e) {
                r.onWriteFailed("No se pudo leer el documento.");
            }
        }
    }
}
