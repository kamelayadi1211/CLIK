package com.kmm.clik;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/** Liste les photos récentes du téléphone (vignettes) et lit une photo choisie. */
@CapacitorPlugin(
    name = "Gallery",
    permissions = {
        @Permission(alias = "images", strings = { Manifest.permission.READ_MEDIA_IMAGES }),
        @Permission(alias = "legacy", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class GalleryPlugin extends Plugin {

    private String alias() {
        return Build.VERSION.SDK_INT >= 33 ? "images" : "legacy";
    }

    @PluginMethod
    public void list(PluginCall call) {
        if (getPermissionState(alias()) != PermissionState.GRANTED) {
            requestPermissionForAlias(alias(), call, "afterPermission");
            return;
        }
        doList(call);
    }

    @PermissionCallback
    private void afterPermission(PluginCall call) {
        if (getPermissionState(alias()) == PermissionState.GRANTED) doList(call);
        else call.reject("denied");
    }

    private void doList(final PluginCall call) {
        final int limit = call.getInt("limit", 30);
        final int offset = call.getInt("offset", 0);
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    ContentResolver cr = getContext().getContentResolver();
                    Uri base = MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
                    String[] proj = { MediaStore.Images.Media._ID };
                    Cursor c;
                    if (Build.VERSION.SDK_INT >= 26) {
                        Bundle b = new Bundle();
                        b.putStringArray(ContentResolver.QUERY_ARG_SORT_COLUMNS, new String[] { MediaStore.Images.Media.DATE_ADDED });
                        b.putInt(ContentResolver.QUERY_ARG_SORT_DIRECTION, ContentResolver.QUERY_SORT_DIRECTION_DESCENDING);
                        b.putInt(ContentResolver.QUERY_ARG_LIMIT, limit);
                        b.putInt(ContentResolver.QUERY_ARG_OFFSET, offset);
                        c = cr.query(base, proj, b, null);
                    } else {
                        c = cr.query(base, proj, null, null, MediaStore.Images.Media.DATE_ADDED + " DESC LIMIT " + limit + " OFFSET " + offset);
                    }
                    JSArray items = new JSArray();
                    if (c != null) {
                        while (c.moveToNext()) {
                            long id = c.getLong(0);
                            Uri uri = ContentUris.withAppendedId(base, id);
                            Bitmap bmp = null;
                            try {
                                if (Build.VERSION.SDK_INT >= 29) bmp = cr.loadThumbnail(uri, new Size(240, 240), null);
                                else bmp = MediaStore.Images.Thumbnails.getThumbnail(cr, id, MediaStore.Images.Thumbnails.MINI_KIND, null);
                            } catch (Exception ignore) { }
                            if (bmp == null) continue;
                            ByteArrayOutputStream out = new ByteArrayOutputStream();
                            bmp.compress(Bitmap.CompressFormat.JPEG, 72, out);
                            JSObject o = new JSObject();
                            o.put("id", String.valueOf(id));
                            o.put("thumb", "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                            items.put(o);
                        }
                        c.close();
                    }
                    JSObject res = new JSObject();
                    res.put("items", items);
                    call.resolve(res);
                } catch (Exception e) {
                    call.reject("list: " + e.getMessage());
                }
            }
        });
    }

    @PluginMethod
    public void read(final PluginCall call) {
        final String id = call.getString("id");
        if (id == null) { call.reject("id"); return; }
        getBridge().execute(new Runnable() {
            @Override
            public void run() {
                try {
                    ContentResolver cr = getContext().getContentResolver();
                    Uri uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, Long.parseLong(id));
                    BitmapFactory.Options bo = new BitmapFactory.Options();
                    bo.inJustDecodeBounds = true;
                    InputStream a = cr.openInputStream(uri);
                    BitmapFactory.decodeStream(a, null, bo);
                    a.close();
                    int s = 1;
                    while (Math.max(bo.outWidth, bo.outHeight) / s > 2400) s *= 2;
                    BitmapFactory.Options o2 = new BitmapFactory.Options();
                    o2.inSampleSize = s;
                    InputStream b = cr.openInputStream(uri);
                    Bitmap bmp = BitmapFactory.decodeStream(b, null, o2);
                    b.close();
                    if (bmp == null) { call.reject("decode"); return; }
                    int rot = 0;
                    try {
                        InputStream e = cr.openInputStream(uri);
                        int ori = new ExifInterface(e).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1);
                        e.close();
                        if (ori == 6) rot = 90; else if (ori == 3) rot = 180; else if (ori == 8) rot = 270;
                    } catch (Exception ignore) { }
                    if (rot != 0) {
                        Matrix m = new Matrix();
                        m.postRotate(rot);
                        bmp = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
                    }
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    bmp.compress(Bitmap.CompressFormat.JPEG, 88, out);
                    JSObject res = new JSObject();
                    res.put("data", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                    call.resolve(res);
                } catch (Exception e) {
                    call.reject("read: " + e.getMessage());
                }
            }
        });
    }
}
