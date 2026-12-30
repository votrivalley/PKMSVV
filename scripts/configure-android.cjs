'use strict';
// Support both orientations: apply after 'npx cap add android' (fresh every CI run).
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const version=require('../package.json').version;
const versionCode=require('./verify-android-signing.cjs').currentReleaseCode();
if(!Number.isSafeInteger(versionCode)||versionCode<1)throw Error('Invalid Android release version');
const gradle=path.join(root,'android/app/build.gradle');
let config=fs.readFileSync(gradle,'utf8');
if(!/versionCode\s+\d+/.test(config)||!/versionName\s+"[^"]+"/.test(config))
 throw Error('Android version fields missing');
config=config.replace(/versionCode\s+\d+/,'versionCode '+versionCode)
 .replace(/versionName\s+"[^"]+"/,'versionName "'+version+'"');
fs.writeFileSync(gradle,config,'utf8');
const file=path.join(__dirname,'..','android','app','src','main','AndroidManifest.xml');
if(!fs.existsSync(file))throw Error('Native Android project not generated');
let xml=fs.readFileSync(file,'utf8');
const main='android:name=".MainActivity"';
if(!xml.includes(main))throw Error('Unexpected Capacitor native template');
xml=xml.replace(/<activity\b[^>]*android:name="\.MainActivity"[^>]*>/,tag=>
 tag.replace(/\s+android:screenOrientation="[^"]*"/g,'')
    .replace(main,main+'\n            android:screenOrientation="sensor"'));
fs.writeFileSync(file,xml,'utf8');
// Capacitor must handle orientation changes in-place; recreating the
// WebView would discard the current Pokémon page and unsaved UI state.
const mainTag=xml.match(/<activity\b[^>]*android:name="\.MainActivity"[^>]*>/)?.[0];
if(!mainTag)throw Error('Cannot validate MainActivity rotation configuration');
const changes=mainTag.match(/android:configChanges="([^"]*)"/)?.[1]?.split('|')||[];
for(const required of ['orientation','screenSize','screenLayout','smallestScreenSize'])if(!changes.includes(required))throw Error('MainActivity missing configChanges '+required);
console.log('PKMSVV Android portrait and landscape enabled.');


// Native fullscreen control: the Fullscreen API can be restricted by WebView.
const mainJava=path.join(__dirname,'..','android','app','src','main','java');
function findMain(dir){
 for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,entry.name);
  if(entry.isDirectory()){const found=findMain(p);if(found)return found;}
  else if(entry.name==='MainActivity.java')return p;
 }
 return null;
}
const mainFile=findMain(mainJava);
if(!mainFile)throw Error('Android MainActivity.java not found');
const src=fs.readFileSync(mainFile,'utf8');
const packageMatch=src.match(/package\s+([\w.]+)\s*;/);
if(!packageMatch)throw Error('Android package declaration not found');
const pkg=packageMatch[1];
fs.writeFileSync(mainFile,[
 'package '+pkg+';',
 'import android.os.Bundle;',
 'import com.getcapacitor.BridgeActivity;',
 'public class MainActivity extends BridgeActivity {',
 '  @Override protected void onCreate(Bundle state){',
 '    registerPlugin(PKMSVVScreen.class);',
 '    registerPlugin(PKMSVVUpdater.class);',
 '    super.onCreate(state);',
 '    PKMSVVScreen.reapply(this);',
 '  }',
 '  @Override public void onResume(){',
 '    super.onResume();',
 '    PKMSVVScreen.reapply(this);',
 '  }',
 '  @Override public void onWindowFocusChanged(boolean focused){',
 '    super.onWindowFocusChanged(focused);',
 '    if(focused) PKMSVVScreen.reapply(this);',
 '  }',
 // Capacitor destroys its WebView only when the window is detached. Android can
 // relaunch the first Activity before it was ever attached; the old game would then
 // keep running beside the new one, with music, saves and a dead plugin thread.
 '  @Override public void onDestroy(){',
 '    final android.webkit.WebView view=bridge==null?null:bridge.getWebView();',
 '    super.onDestroy();',
 '    if(view!=null&&!view.isAttachedToWindow()) view.destroy();',
 '  }',
 '}',''
].join('\n'),'utf8');
const nativeSource="package __PACKAGE__;\n\nimport android.app.Activity;\nimport android.content.Intent;\nimport android.net.Uri;\nimport android.os.Build;\nimport android.view.WindowInsets;\nimport android.view.WindowInsetsController;\nimport android.view.View;\nimport android.view.Window;\nimport android.view.WindowManager;\nimport com.getcapacitor.JSObject;\nimport com.getcapacitor.Plugin;\nimport com.getcapacitor.PluginCall;\nimport com.getcapacitor.PluginMethod;\nimport com.getcapacitor.annotation.CapacitorPlugin;\n\n@CapacitorPlugin(name = \"PKMSVVScreen\")\npublic class PKMSVVScreen extends Plugin {\n  private static volatile boolean immersive = true;\n  public static void reapply(Activity activity) { if (immersive) apply(activity,true); }\n  private static void apply(Activity activity,boolean enabled) {\n    immersive=true;\n    final Window window=activity.getWindow();\n    final View decor=window.getDecorView();\n    // Separate modern insets handling from legacy system UI flags.\n    if (Build.VERSION.SDK_INT >= 30 && window.getInsetsController()!=null) {\n      window.setDecorFitsSystemWindows(false);\n      WindowInsetsController bars=window.getInsetsController();\n      bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);\n      bars.hide(WindowInsets.Type.statusBars()|WindowInsets.Type.navigationBars());\n    } else {\n      window.addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);\n      decor.setSystemUiVisibility(\n        View.SYSTEM_UI_FLAG_FULLSCREEN |\n        View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |\n        View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY |\n        View.SYSTEM_UI_FLAG_LAYOUT_STABLE |\n        View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |\n        View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION\n      );\n    }\n  }\n\n  @PluginMethod\n  public void pokemonOrientation(PluginCall call) {\n    getActivity().runOnUiThread(()->{\n      getActivity().setRequestedOrientation(android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR);\n      call.resolve();\n    });\n  }\n\n  @PluginMethod\n  public void openOnline(PluginCall call) {\n    getActivity().runOnUiThread(()->{\n      try {\n        Intent intent=new Intent(Intent.ACTION_VIEW,Uri.parse(\"https://pkmsvv-b84d2.web.app/\"));\n        intent.addCategory(Intent.CATEGORY_BROWSABLE);\n        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);\n        getActivity().startActivity(intent);\n        call.resolve();\n      } catch(Exception e) { call.reject(\"Không mở được trình duyệt Web Online.\",e); }\n    });\n  }\n  @PluginMethod\n  public void state(PluginCall call) {\n    JSObject result=new JSObject();\n    result.put(\"enabled\",immersive);\n    result.put(\"requestedOrientation\",getActivity().getRequestedOrientation());\n    // Report VISIBLE system bars, not only the last requested immersive flag.\n    final View decor=getActivity().getWindow().getDecorView();\n    boolean fullscreen=immersive;\n    if (Build.VERSION.SDK_INT>=30 && decor.getRootWindowInsets()!=null) {\n      WindowInsets insets=decor.getRootWindowInsets();\n      fullscreen=!insets.isVisible(WindowInsets.Type.statusBars()) &&\n        !insets.isVisible(WindowInsets.Type.navigationBars());\n    } else {\n      int flags=decor.getSystemUiVisibility();\n      fullscreen=(flags & View.SYSTEM_UI_FLAG_FULLSCREEN)!=0 &&\n        (flags & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION)!=0;\n    }\n    result.put(\"fullscreen\",fullscreen);\n    call.resolve(result);\n  }\n  @PluginMethod\n  public void toggle(PluginCall call) {\n    // Player builds no longer expose a windowed toggle.\n    final boolean enabled=true;\n    getActivity().runOnUiThread(()->{\n      apply(getActivity(),enabled);\n      JSObject result=new JSObject();\n      result.put(\"enabled\",enabled);\n      call.resolve(result);\n    });\n  }\n}\n";
fs.writeFileSync(path.join(path.dirname(mainFile),'PKMSVVScreen.java'),
  nativeSource.replace('__PACKAGE__',pkg),'utf8');
console.log('PKMSVV: Android native fullscreen bridge ready');

// PKMSVV in-app updater: private cache only; system installer keeps app data.
const updaterTemplate=fs.readFileSync(path.join(root,'src/native-android/PKMSVVUpdater.java'),'utf8');
fs.writeFileSync(path.join(path.dirname(mainFile),'PKMSVVUpdater.java'),updaterTemplate.replace('__PACKAGE__',pkg),'utf8');
// Android identifies a provider instance by its component class as well as authority.
// Capacitor already uses FileProvider; sharing that class makes Android route this
// private APK URI to Capacitor's other authority and the system installer refuses it.
fs.writeFileSync(path.join(path.dirname(mainFile),'PKMSVVUpdateFileProvider.java'),
 'package '+pkg+';\npublic class PKMSVVUpdateFileProvider extends androidx.core.content.FileProvider {}\n','utf8');
const nativeAssets=path.join(root,'android/app/src/main/assets');fs.mkdirSync(nativeAssets,{recursive:true});
fs.copyFileSync(path.join(root,'config/update-channel.json'),path.join(nativeAssets,'pkmsvv-update-config.json'));
const providerXml=path.join(root,'android/app/src/main/res/xml');fs.mkdirSync(providerXml,{recursive:true});
fs.writeFileSync(path.join(providerXml,'pkmsvv_update_paths.xml'),'<?xml version="1.0" encoding="utf-8"?><paths xmlns:android="http://schemas.android.com/apk/res/android"><cache-path name="verified_update" path="pkmsvv-updates/" /></paths>');
let updateManifest=fs.readFileSync(file,'utf8');
if(!updateManifest.includes('android.permission.ACCESS_NETWORK_STATE'))updateManifest=updateManifest.replace('</manifest>','<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />\n</manifest>');
if(!updateManifest.includes('android.permission.REQUEST_INSTALL_PACKAGES'))updateManifest=updateManifest.replace('</manifest>','<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n</manifest>');
updateManifest=updateManifest.replace(/<provider\b[^>]*android:authorities="\$\{applicationId\}\.pkmsvvupdates"[\s\S]*?<\/provider>/g,'');
updateManifest=updateManifest.replace('</application>','<provider android:name="'+pkg+'.PKMSVVUpdateFileProvider" android:authorities="${applicationId}.pkmsvvupdates" android:exported="false" android:grantUriPermissions="true"><meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/pkmsvv_update_paths" /></provider>\n</application>');
fs.writeFileSync(file,updateManifest,'utf8');
console.log('PKMSVV: signed-feed Android updater and private APK provider ready');
