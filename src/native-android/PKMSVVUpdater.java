package __PACKAGE__;
import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.net.ConnectivityManager;
import android.os.Build;
import android.os.Looper;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.spec.X509EncodedKeySpec;
import java.util.*;
import java.util.concurrent.Executors;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

@CapacitorPlugin(name="PKMSVVUpdater")
public class PKMSVVUpdater extends Plugin {
 private final ExecutorService worker=Executors.newSingleThreadExecutor();
 private JSONObject config,manifest,envelope;private volatile String phase="idle",error="",installStage="idle";
 private volatile long downloaded=0,total=0;private volatile boolean ready=false,busy=false;
 private File folder,apk;private android.content.SharedPreferences prefs;
 @Override public void load(){try{
  config=new JSONObject(new String(readLimited(getContext().getAssets().open("pkmsvv-update-config.json"),180000),StandardCharsets.UTF_8));
  folder=new File(getContext().getCacheDir(),"pkmsvv-updates");if(!folder.isDirectory()&&!folder.mkdirs())throw new IOException("Update folder unavailable");
  apk=new File(folder,"update.apk");prefs=getContext().getSharedPreferences("pkmsvv-updater",0);
  File pending=new File(folder,"pending.json");if(pending.isFile())try{JSONObject e=new JSONObject(new String(readLimited(new FileInputStream(pending),180000),StandardCharsets.UTF_8));JSONObject m=verify(e);if(m.getLong("build")>installedCode()&&apk.length()==m.getJSONObject("platforms").getJSONObject("android").getLong("bytes")){manifest=m;envelope=e;ready=true;phase="ready";total=downloaded=apk.length();}}catch(Exception ignored){}
 }catch(Exception e){phase="error";error=e.getMessage();}}
 @Override protected void handleOnDestroy(){worker.shutdownNow();}
 private long installedCode()throws Exception{PackageInfo p=getContext().getPackageManager().getPackageInfo(getContext().getPackageName(),0);return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
 private boolean ownPage(){
  final AtomicBoolean valid=new AtomicBoolean(false);final CountDownLatch done=new CountDownLatch(1);
  Runnable check=()->{try{Uri u=Uri.parse(getBridge().getWebView().getUrl());valid.set("https".equals(u.getScheme())&&"localhost".equals(u.getHost()));}catch(Exception ignored){}finally{done.countDown();}};
  try{if(Looper.myLooper()==Looper.getMainLooper())check.run();else{getActivity().runOnUiThread(check);if(!done.await(2,TimeUnit.SECONDS))return false;}return valid.get();}catch(Exception e){return false;}
 }
 private boolean permit(PluginCall call){if(!ownPage()||config==null){call.reject("Update request rejected");return false;}return true;}
 private JSObject state(){JSObject s=new JSObject();try{s.put("phase",phase);s.put("build",installedCode());s.put("auto",prefs==null||prefs.getBoolean("auto",true));s.put("autoDownloadAllowed",!((ConnectivityManager)getContext().getSystemService(android.content.Context.CONNECTIVITY_SERVICE)).isActiveNetworkMetered());s.put("ready",ready);s.put("busy",busy);s.put("installStage",installStage);s.put("androidSdk",Build.VERSION.SDK_INT);s.put("installPermissionGranted",Build.VERSION.SDK_INT<26||getContext().getPackageManager().canRequestPackageInstalls());s.put("needsPermission",ready&&Build.VERSION.SDK_INT>=26&&!getContext().getPackageManager().canRequestPackageInstalls());s.put("error",error);s.put("downloaded",downloaded);s.put("total",total);if(manifest!=null){s.put("latestBuild",manifest.getLong("build"));s.put("version",manifest.getString("version"));}}catch(Exception e){s.put("error","Update identity unavailable");}return s;}
 private static byte[] readLimited(InputStream in,int max)throws IOException{try(InputStream input=in;ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] b=new byte[16384];int n,total=0;while((n=input.read(b))!=-1){total+=n;if(total>max)throw new IOException("Update response too large");out.write(b,0,n);}return out.toByteArray();}}
 private static void artifact(String value)throws Exception{if(!value.matches("https://github\\.com/votrivalley/PKMSVV/releases/download/pkmsvv-beta-[0-9]+-[a-f0-9]{12}/[A-Za-z0-9._-]+\\.(exe|apk)"))throw new Exception("Invalid update URL");}
 private InputStream request(String address)throws Exception{URL url=new URL(address);for(int i=0;i<6;i++){String h=url.getHost();if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||!Arrays.asList("raw.githubusercontent.com","github.com","release-assets.githubusercontent.com","objects.githubusercontent.com").contains(h))throw new IOException("Untrusted update endpoint");HttpURLConnection c=(HttpURLConnection)url.openConnection();c.setConnectTimeout(12000);c.setReadTimeout(20000);c.setInstanceFollowRedirects(false);c.setRequestProperty("User-Agent","PKMSVV-InApp-Updater");c.setRequestProperty("Cache-Control","no-cache");int code=c.getResponseCode();if(Arrays.asList(301,302,303,307,308).contains(code)){String next=c.getHeaderField("Location");c.disconnect();url=new URL(url,next);continue;}if(code!=200){c.disconnect();throw new IOException("Update server HTTP "+code);}return new FilterInputStream(c.getInputStream()){@Override public void close()throws IOException{try{super.close();}finally{c.disconnect();}}};}throw new IOException("Too many update redirects");}
 private JSONObject verify(JSONObject e)throws Exception{
  String payload=e.getString("payload"),sig=e.getString("signature");if(payload.length()>175000||sig.length()>256)throw new Exception("Invalid update envelope");
  byte[] bytes=android.util.Base64.decode(payload,android.util.Base64.DEFAULT);PublicKey key=KeyFactory.getInstance("EC").generatePublic(new X509EncodedKeySpec(android.util.Base64.decode(config.getString("publicKeySpki"),android.util.Base64.DEFAULT)));
  java.security.Signature check=java.security.Signature.getInstance("SHA256withECDSA");check.initVerify(key);check.update(bytes);if(!check.verify(android.util.Base64.decode(sig,android.util.Base64.DEFAULT)))throw new Exception("Update signature rejected");
  JSONObject m=new JSONObject(new String(bytes,StandardCharsets.UTF_8));if(m.getInt("schema")!=1||!m.getString("product").equals(config.getString("product"))||!m.getString("channel").equals(config.getString("channel"))||m.getLong("build")<1||!m.getString("commit").matches("[a-f0-9]{40}")||m.getString("version").length()>40)throw new Exception("Update identity rejected");
  for(String p:new String[]{"windows","android"}){JSONObject a=m.getJSONObject("platforms").getJSONObject(p);artifact(a.getString("url"));if(!a.getString("url").endsWith(p.equals("android")?".apk":".exe")||a.getLong("bytes")<1||a.getLong("bytes")>config.getLong("maxBytes")||!a.getString("sha256").matches("[a-f0-9]{64}"))throw new Exception("Invalid update artifact");}
  JSONObject a=m.getJSONObject("platforms").getJSONObject("android");if(!a.getString("applicationId").equals(config.getString("androidApplicationId"))||!a.getString("certificateSha256").equals(config.getString("androidCertificateSha256"))||a.getLong("versionCode")!=m.getLong("build"))throw new Exception("Android update identity rejected");return m;
 }
 private static String hex(byte[] bytes){StringBuilder s=new StringBuilder();for(byte b:bytes)s.append(String.format(java.util.Locale.ROOT,"%02x",b&255));return s.toString();}
 private static String sha(File f)throws Exception{MessageDigest d=MessageDigest.getInstance("SHA-256");try(InputStream in=new FileInputStream(f)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1)d.update(b,0,n);}return hex(d.digest());}
 private void persist(JSONObject e)throws Exception{File tmp=new File(folder,"pending.tmp"),dest=new File(folder,"pending.json");try(FileOutputStream out=new FileOutputStream(tmp)){out.write(e.toString().getBytes(StandardCharsets.UTF_8));out.getFD().sync();}if(!tmp.renameTo(dest))throw new IOException("Could not save update state");}
 @PluginMethod public void status(PluginCall call){if(!permit(call))return;try{if("installer".equals(installStage)&&manifest!=null&&installedCode()>=manifest.getLong("build")){installStage="installed";phase="current";ready=false;error="";}}catch(Exception ignored){}call.resolve(state());}
 @PluginMethod public void setAuto(PluginCall call){if(!permit(call))return;Boolean a=call.getBoolean("auto");if(a==null){call.reject("Invalid preference");return;}prefs.edit().putBoolean("auto",a).apply();call.resolve(state());}
 @PluginMethod public void check(PluginCall call){if(!permit(call))return;if(busy){call.resolve(state());return;}busy=true;worker.execute(()->{try{phase="checking";error="";installStage="idle";String supplied=call.getString("envelope");if(supplied!=null&&supplied.length()>180000)throw new Exception("Update response too large");JSONObject e=supplied==null?new JSONObject(new String(readLimited(request(config.getString("feedUrl")+"?at="+(System.currentTimeMillis()/60000)),180000),StandardCharsets.UTF_8)):new JSONObject(supplied);JSONObject m=verify(e);long highest=prefs.getLong("highest",installedCode());if(m.getLong("build")<highest)throw new Exception("Stale update feed rejected");prefs.edit().putLong("highest",m.getLong("build")).apply();if(m.getLong("build")<=installedCode()){manifest=null;envelope=null;phase="current";ready=false;downloaded=total=0;}else{boolean same=ready&&manifest!=null&&manifest.getLong("build")==m.getLong("build")&&manifest.getString("commit").equals(m.getString("commit"))&&manifest.getJSONObject("platforms").getJSONObject("android").getString("sha256").equals(m.getJSONObject("platforms").getJSONObject("android").getString("sha256"))&&apk.length()==m.getJSONObject("platforms").getJSONObject("android").getLong("bytes");manifest=m;envelope=e;ready=same;phase=same?"ready":"available";total=m.getJSONObject("platforms").getJSONObject("android").getLong("bytes");}}catch(Exception e){phase=ready?"ready":"error";error=e.getMessage();}finally{busy=false;call.resolve(state());}});}
 @PluginMethod public void download(PluginCall call){if(!permit(call))return;if(busy||manifest==null||ready){call.resolve(state());return;}busy=true;final JSONObject selected=manifest,selectedEnvelope=envelope;worker.execute(()->{File part=new File(folder,"update.apk.part");try{phase="downloading";error="";installStage="idle";downloaded=0;JSONObject a=selected.getJSONObject("platforms").getJSONObject("android");total=a.getLong("bytes");MessageDigest digest=MessageDigest.getInstance("SHA-256");long deadline=System.currentTimeMillis()+180000;try(InputStream in=request(a.getString("url"));FileOutputStream out=new FileOutputStream(part)){byte[] b=new byte[65536];int n;while((n=in.read(b))!=-1){downloaded+=n;if(Thread.currentThread().isInterrupted()||downloaded>total||System.currentTimeMillis()>deadline)throw new IOException("Update download limit exceeded");digest.update(b,0,n);out.write(b,0,n);}out.getFD().sync();}if(downloaded!=total||!hex(digest.digest()).equals(a.getString("sha256")))throw new Exception("Update file integrity rejected");if(!part.renameTo(apk))throw new IOException("Could not stage update");persist(selectedEnvelope);ready=true;phase="ready";}catch(Exception e){part.delete();ready=false;phase="error";error=e.getMessage();}finally{busy=false;call.resolve(state());}});}
 private void validateApk()throws Exception{
  JSONObject m=verify(envelope),a=m.getJSONObject("platforms").getJSONObject("android");if(m.getLong("build")<=installedCode()||apk.length()!=a.getLong("bytes")||!sha(apk).equals(a.getString("sha256")))throw new Exception("Staged APK integrity rejected");
  PackageManager pm=getContext().getPackageManager();int flags=Build.VERSION.SDK_INT>=28?(PackageManager.GET_SIGNING_CERTIFICATES | PackageManager.GET_SIGNATURES):PackageManager.GET_SIGNATURES;PackageInfo p=pm.getPackageArchiveInfo(apk.getAbsolutePath(),flags);if(p==null||p.applicationInfo==null||(p.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0||!p.packageName.equals(getContext().getPackageName())||!p.packageName.equals(config.getString("androidApplicationId"))||!m.getString("version").equals(p.versionName)||(Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode)!=m.getLong("build"))throw new Exception("APK package/version rejected");
  // Some Android package parsers return no SigningInfo for archives.
  // Keep the signed feed, exact APK digest and pinned single signer mandatory.
  Signature[] signatures=Build.VERSION.SDK_INT>=28 && p.signingInfo!=null
      ?p.signingInfo.getApkContentsSigners():p.signatures;
  if(signatures==null||signatures.length==0)throw new Exception("APK signer unavailable");
  if(signatures.length!=1||signatures[0]==null||!hex(MessageDigest.getInstance("SHA-256").digest(signatures[0].toByteArray())).equals(config.getString("androidCertificateSha256")))throw new Exception("APK signing certificate rejected");
 }
 // Only updater-owned cache files may be invalidated. Never touch the save.
 private void invalidateStagedApk(){
  ready=false;downloaded=0;
  new File(folder,"pending.json").delete();new File(folder,"pending.tmp").delete();
  apk.delete();new File(folder,"update.apk.part").delete();
  phase=manifest!=null?"available":"error";
 }
 private String message(Exception e){return e.getMessage()==null?e.getClass().getSimpleName():e.getMessage();}
 private void installFailure(PluginCall call,Exception e,boolean invalidate){
  if(invalidate)invalidateStagedApk();
  error=message(e);installStage="error";busy=false;
  call.reject(error,e);
 }
 private Intent installIntent(String action,Uri uri){
  Intent intent=new Intent(action);
  if(Intent.ACTION_VIEW.equals(action))intent.setDataAndType(uri,"application/vnd.android.package-archive");
  else intent.setData(uri);
  intent.setClipData(ClipData.newRawUri("Verified update APK",uri));
  intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
  return intent;
 }
 @PluginMethod public void install(PluginCall call){
  if(!permit(call))return;
  if(busy||!ready){call.reject("No verified update ready");return;}
  busy=true;error="";installStage="verifying";
  worker.execute(()->{
   try{validateApk();}catch(Exception e){installFailure(call,e,true);return;}
   try{
    android.app.Activity activity=getActivity();
    if(activity==null||activity.isFinishing()||activity.isDestroyed())throw new IllegalStateException("Return to the game and apply again");
    activity.runOnUiThread(()->{try{
     if(activity.isFinishing()||activity.isDestroyed())throw new IllegalStateException("Return to the game and apply again");
     if(Build.VERSION.SDK_INT>=26&&!getContext().getPackageManager().canRequestPackageInstalls()){
      activity.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+getContext().getPackageName())));
      installStage="permission";busy=false;call.resolve(state());return;
     }
     Uri uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".pkmsvvupdates",apk);
     // Keep the tested VIEW path. Fallback only when Android has no handler.
     // Never bypass OS permissions, signature checks or user confirmation.
     try{activity.startActivity(installIntent(Intent.ACTION_VIEW,uri));}
     catch(ActivityNotFoundException unavailable){activity.startActivity(installIntent(Intent.ACTION_INSTALL_PACKAGE,uri));}
     installStage="installer";busy=false;call.resolve(state());
    }catch(Exception e){installFailure(call,e,false);}});
   }catch(Exception e){installFailure(call,e,false);}
  });
 }
}
