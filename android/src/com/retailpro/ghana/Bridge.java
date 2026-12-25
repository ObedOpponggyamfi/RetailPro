package com.retailpro.ghana;
import android.bluetooth.*;
import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import android.net.Uri;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import org.json.*;
import java.io.*;
import java.util.Arrays;

/** Everything the interface may ask of Android. All calls arrive on one WebView thread, so transactions are safe. */
public class Bridge {
  private final MainActivity act;
  private SQLiteDatabase db;
  Bridge(MainActivity a) { act = a; }

  private SQLiteDatabase db() {
    if (db == null) db = act.openOrCreateDatabase("retailpro.db", Context.MODE_PRIVATE, null);
    return db;
  }
  private static void bind(SQLiteProgram p, JSONArray a) throws JSONException {
    for (int i = 0; i < a.length(); i++) {
      Object v = a.get(i);
      if (v == JSONObject.NULL) p.bindNull(i + 1);
      else if (v instanceof Integer || v instanceof Long) p.bindLong(i + 1, ((Number) v).longValue());
      else if (v instanceof Number) p.bindDouble(i + 1, ((Number) v).doubleValue());
      else if (v instanceof Boolean) p.bindLong(i + 1, ((Boolean) v) ? 1 : 0);
      else p.bindString(i + 1, v.toString());
    }
  }
  private static String err(Throwable e) {
    try { return new JSONObject().put("error", String.valueOf(e.getMessage())).toString(); }
    catch (JSONException x) { return "{\"error\":\"unknown\"}"; }
  }

  @JavascriptInterface public String query(String sql, String params) {
    Cursor c = null;
    try {
      final JSONArray a = new JSONArray(params);
      // rawQuery() can only bind text; binding through the factory keeps numbers numeric.
      c = db().rawQueryWithFactory(new SQLiteDatabase.CursorFactory() {
        @Override public Cursor newCursor(SQLiteDatabase d, SQLiteCursorDriver drv, String table, SQLiteQuery q) {
          try { bind(q, a); } catch (JSONException e) { throw new RuntimeException(e); }
          return new SQLiteCursor(drv, table, q);
        }
      }, sql, null, null);
      JSONArray rows = new JSONArray();
      String[] names = c.getColumnNames();
      while (c.moveToNext()) {
        JSONObject o = new JSONObject();
        for (int i = 0; i < names.length; i++) {
          switch (c.getType(i)) {
            case Cursor.FIELD_TYPE_NULL: o.put(names[i], JSONObject.NULL); break;
            case Cursor.FIELD_TYPE_INTEGER: o.put(names[i], c.getLong(i)); break;
            case Cursor.FIELD_TYPE_FLOAT: o.put(names[i], c.getDouble(i)); break;
            default: o.put(names[i], c.getString(i));
          }
        }
        rows.put(o);
      }
      return new JSONObject().put("rows", rows).toString();
    } catch (Throwable e) { return err(e); }
    finally { if (c != null) c.close(); }
  }

  @JavascriptInterface public String run(String sql, String params) {
    SQLiteStatement s = null;
    try {
      s = db().compileStatement(sql);
      bind(s, new JSONArray(params));
      String head = sql.trim().toUpperCase(java.util.Locale.ROOT);
      JSONObject o = new JSONObject();
      if (head.startsWith("INSERT")) o.put("id", s.executeInsert());
      else if (head.startsWith("UPDATE") || head.startsWith("DELETE")) o.put("changes", s.executeUpdateDelete());
      else s.execute();
      return o.toString();
    } catch (Throwable e) { return err(e); }
    finally { if (s != null) s.close(); }
  }
  @JavascriptInterface public String begin() { try { db().beginTransaction(); return "{}"; } catch (Throwable e) { return err(e); } }
  @JavascriptInterface public String end(boolean ok) {
    try {
      if (db().inTransaction()) { try { if (ok) db.setTransactionSuccessful(); } finally { db.endTransaction(); } }
      return "{}";
    } catch (Throwable e) { return err(e); }
  }

  // ---- automatic on-phone copies ----
  private File backups() { File d = new File(act.getFilesDir(), "backups"); d.mkdirs(); return d; }
  @JavascriptInterface public String backupWrite(String name, String text) {
    try {
      File tmp = new File(backups(), "tmp.part");
      FileOutputStream o = new FileOutputStream(tmp);
      try { o.write(text.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); }
      if (!tmp.renameTo(new File(backups(), new File(name).getName()))) throw new IOException("Could not store the copy");
      File[] f = backups().listFiles(new FilenameFilter() { @Override public boolean accept(File d, String n) { return n.endsWith(".json"); } });
      if (f != null) { Arrays.sort(f); for (int i = 0; i < f.length - 7; i++) f[i].delete(); }
      return "{}";
    } catch (Throwable e) { return err(e); }
  }
  @JavascriptInterface public String backupList() {
    JSONArray a = new JSONArray(); String[] n = backups().list();
    if (n != null) { Arrays.sort(n); for (int i = n.length - 1; i >= 0; i--) if (n[i].endsWith(".json")) a.put(n[i]); }
    return a.toString();
  }
  @JavascriptInterface public String backupRead(String name) {
    try {
      InputStream in = new FileInputStream(new File(backups(), new File(name).getName()));
      try {
        ByteArrayOutputStream b = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int k;
        while ((k = in.read(buf)) > 0) b.write(buf, 0, k);
        return b.toString("UTF-8");
      } finally { in.close(); }
    } catch (Throwable e) { return ""; }
  }

  // ---- Bluetooth receipt printer (already paired in the phone's settings) ----
  private static final java.util.UUID SERIAL = java.util.UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
  private final Object printing = new Object();
  @JavascriptInterface public String btList() {
    try {
      JSONArray list = new JSONArray(); JSONObject o = new JSONObject().put("list", list);
      if (!act.mayUseBluetooth()) return o.put("need", 1).toString(); // asks, then calls App.onBt()
      BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter();
      if (a == null) return o.put("error", "This phone has no Bluetooth.").toString();
      if (!a.isEnabled()) return o.put("error", "Bluetooth is off. Switch it on, then open this page again.").toString();
      for (BluetoothDevice d : a.getBondedDevices()) list.put(new JSONObject().put("addr", d.getAddress()).put("name", d.getName() == null ? d.getAddress() : d.getName()));
      return o.toString();
    } catch (Throwable e) { return "{\"list\":[],\"error\":\"Bluetooth could not be read.\"}"; }
  }
  @JavascriptInterface public void btPrint(final String addr, String b64) {
    final byte[] data = Base64.decode(b64, Base64.DEFAULT);
    new Thread(new Runnable() { @Override public void run() {
      String bad = null;
      synchronized (printing) {
        BluetoothSocket s = null;
        try {
          BluetoothAdapter a = BluetoothAdapter.getDefaultAdapter();
          if (!act.mayUseBluetooth()) throw new IOException("allow Nearby devices for this app");
          if (a == null || !a.isEnabled()) throw new IOException("Bluetooth is off");
          BluetoothDevice d = a.getRemoteDevice(addr);
          try { s = d.createRfcommSocketToServiceRecord(SERIAL); s.connect(); }
          catch (IOException e) { // some small printers accept only an unsecured link
            try { s.close(); } catch (Exception x) { }
            s = d.createInsecureRfcommSocketToServiceRecord(SERIAL);
            try { s.connect(); } catch (IOException x) { throw new IOException("the printer did not answer. Check that it is on, charged and near"); }
          }
          OutputStream o = s.getOutputStream();
          for (int i = 0; i < data.length; i += 256) { o.write(data, i, Math.min(256, data.length - i)); o.flush(); Thread.sleep(20); }
          Thread.sleep(500 + data.length / 3); // closing at once would cut the end off
        } catch (Throwable e) { bad = e instanceof IOException && e.getMessage() != null ? e.getMessage() : "check the printer"; }
        finally { if (s != null) try { s.close(); } catch (IOException e) { } }
      }
      final String m = bad;
      act.runOnUiThread(new Runnable() { @Override public void run() { act.js("App.onPrinted(" + (m == null) + "," + JSONObject.quote(m == null ? "" : m) + ")"); } });
    }}).start();
  }

  // ---- files ----
  @JavascriptInterface public void saveFile(final String name, final String b64) {
    final byte[] data = Base64.decode(b64, Base64.DEFAULT);
    act.runOnUiThread(new Runnable() { @Override public void run() { act.saveAs(name, data); } });
  }
  @JavascriptInterface public String shareFile(String name, String b64) {
    try {
      File[] old = ShareProvider.dir(act).listFiles();
      if (old != null) for (File f : old) if (System.currentTimeMillis() - f.lastModified() > 86400000L) f.delete();
      final String safe = name.replaceAll("[^A-Za-z0-9._ -]", "_");
      FileOutputStream o = new FileOutputStream(new File(ShareProvider.dir(act), safe));
      try { o.write(Base64.decode(b64, Base64.DEFAULT)); } finally { o.close(); }
      final Uri u = new Uri.Builder().scheme("content").authority("com.retailpro.ghana.share").appendPath(safe).build();
      act.runOnUiThread(new Runnable() { @Override public void run() {
        Intent i = new Intent(Intent.ACTION_SEND).setType(ShareProvider.mime(safe)).putExtra(Intent.EXTRA_STREAM, u)
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri(safe, u));
        act.startActivity(Intent.createChooser(i, "Share " + safe));
      }});
      return "{}";
    } catch (Throwable e) { return err(e); }
  }
  @JavascriptInterface public void shareText(final String text) {
    act.runOnUiThread(new Runnable() { @Override public void run() {
      act.startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), "Share"));
    }});
  }
  @JavascriptInterface public void printPdf(final String name, String b64) {
    final byte[] data = Base64.decode(b64, Base64.DEFAULT);
    act.runOnUiThread(new Runnable() { @Override public void run() { act.print(name, data); } });
  }
}
