# Ajuste le projet Android généré par Capacitor : caméra, vibration, paysage, version.
import re, sys, os
run = sys.argv[1] if len(sys.argv) > 1 else '1'
m = 'android/app/src/main/AndroidManifest.xml'
s = open(m).read()
perms = ('<uses-permission android:name="android.permission.CAMERA" />\n'
         '    <uses-permission android:name="android.permission.VIBRATE" />\n'
         '    <uses-feature android:name="android.hardware.camera" android:required="false" />\n'
         '    <uses-feature android:name="android.hardware.camera.flash" android:required="false" />\n')
if 'android.permission.CAMERA' not in s:
    s = s.replace('<uses-permission android:name="android.permission.INTERNET" />',
                  '<uses-permission android:name="android.permission.INTERNET" />\n    ' + perms, 1)
s = re.sub(r'<activity\b(?![^>]*screenOrientation)', '<activity android:screenOrientation="sensorLandscape"', s, count=1)
open(m, 'w').write(s)
g = 'android/app/build.gradle'
t = open(g).read()
t = re.sub(r'versionCode \d+', 'versionCode ' + run, t)
t = re.sub(r'versionName "[^"]*"', 'versionName "1.0.' + run + '"', t)
# APK final (release) signé avec la clé du projet, schémas v1 + v2 + v3 : accepté par tous les Android (Xiaomi/MIUI compris)
if 'signingConfigs' not in t:
    t = t.replace('    buildTypes {', '''    lint {
        checkReleaseBuilds false
        abortOnError false
    }
    signingConfigs {
        reel {
            storeFile file('../../debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
            enableV1Signing true
            enableV2Signing true
            enableV3Signing true
        }
    }
    buildTypes {''', 1)
    t = re.sub(r'(buildTypes \{\s*release \{)', r'\1\n            signingConfig signingConfigs.reel', t, count=1)
assert 'signingConfig signingConfigs.reel' in t, 'build.gradle : signature non ajoutée'
open(g, 'w').write(t)
d = 'android/app/src/main/java/com/idmixstudio/reeltactic'
os.makedirs(d, exist_ok=True)
open(d + '/MainActivity.java', 'w').write(open('native/MainActivity.java').read())
print('Android ajusté : version 1.0.' + run)
