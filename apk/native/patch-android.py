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
open(g, 'w').write(t)
d = 'android/app/src/main/java/com/idmixstudio/reeltactic'
os.makedirs(d, exist_ok=True)
open(d + '/MainActivity.java', 'w').write(open('native/MainActivity.java').read())
print('Android ajusté : version 1.0.' + run)
