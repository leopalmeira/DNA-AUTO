package br.com.dnaauto.PACKAGE;

import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Environment;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

@CapacitorPlugin(name = "DnaApkInstaller")
public class DnaApkInstallerPlugin extends Plugin {
    private static final String TAG = "DnaApkInstaller";
    private long activeDownloadId = -1L;
    private BroadcastReceiver downloadReceiver;

    @Override
    public void load() {
        downloadReceiver = new BroadcastReceiver() {
            @Override public void onReceive(Context context, Intent intent) {
                if (!DownloadManager.ACTION_DOWNLOAD_COMPLETE.equals(intent.getAction())) return;
                long id = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
                if (id != activeDownloadId) return;
                DownloadManager manager = (DownloadManager) context.getSystemService(Context.DOWNLOAD_SERVICE);
                DownloadManager.Query query = new DownloadManager.Query().setFilterById(id);
                android.database.Cursor cursor = manager.query(query);
                try {
                    if (cursor == null || !cursor.moveToFirst()) return;
                    int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    if (status != DownloadManager.STATUS_SUCCESSFUL) {
                        Log.e(TAG, "Download do APK falhou.");
                        return;
                    }
                    File folder = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    String filename = getContext().getPackageName().endsWith(".oficina")
                        ? "dna-auto-oficina.apk" : "dna-auto-cliente.apk";
                    File apk = new File(folder, filename);
                    Uri contentUri = FileProvider.getUriForFile(context,
                        getContext().getPackageName() + ".fileprovider", apk);
                    Intent install = new Intent(Intent.ACTION_VIEW);
                    install.setDataAndType(contentUri, "application/vnd.android.package-archive");
                    install.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    if (install.resolveActivity(context.getPackageManager()) != null) {
                        context.startActivity(install);
                    }
                } catch (Exception error) {
                    Log.e(TAG, "Não foi possível abrir o instalador Android.", error);
                } finally {
                    if (cursor != null) cursor.close();
                    activeDownloadId = -1L;
                }
            }
        };
        ContextCompat.registerReceiver(getContext(), downloadReceiver,
            new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE),
            ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url", "");
        Uri parsed = Uri.parse(url);
        String expectedName = getContext().getPackageName().endsWith(".oficina")
            ? "dna-auto-oficina.apk" : "dna-auto-cliente.apk";
        if (!"https".equalsIgnoreCase(parsed.getScheme()) ||
            !parsed.getPath().endsWith("/" + expectedName)) {
            call.reject("Endereço de APK inválido.");
            return;
        }
        if (android.os.Build.VERSION.SDK_INT >= 26 &&
            !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent settings = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
            getActivity().startActivity(settings);
            call.reject("Autorize a instalação de aplicativos para o DNA AUTO e toque em atualizar novamente.");
            return;
        }
        try {
            DownloadManager manager = (DownloadManager) getContext().getSystemService(Context.DOWNLOAD_SERVICE);
            File folder = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
            if (folder == null) throw new IllegalStateException("Armazenamento de downloads indisponível.");
            File existing = new File(folder, expectedName);
            if (existing.exists()) existing.delete();
            DownloadManager.Request request = new DownloadManager.Request(parsed);
            request.setTitle("DNA AUTO — " + (expectedName.contains("oficina") ? "Oficina" : "Cliente"));
            request.setDescription("Baixando atualização oficial assinada.");
            request.setMimeType("application/vnd.android.package-archive");
            request.setDestinationInExternalFilesDir(getContext(), Environment.DIRECTORY_DOWNLOADS, expectedName);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setAllowedOverMetered(true);
            request.setAllowedOverRoaming(false);
            activeDownloadId = manager.enqueue(request);
            JSObject result = new JSObject();
            result.put("queued", true);
            result.put("downloadId", activeDownloadId);
            call.resolve(result);
        } catch (Exception error) {
            call.reject("Não foi possível iniciar o download do APK.", error);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (downloadReceiver != null) {
            try { getContext().unregisterReceiver(downloadReceiver); } catch (Exception ignored) {}
            downloadReceiver = null;
        }
        super.handleOnDestroy();
    }
}
