# From test app to Play Store

The `open-world.apk` we send round is a test app. The Play Store needs three things it doesn't have: your own signing key, the AAB file type, and its final ID.

## Once
1. Open a Google Play developer account (there is a fee) and confirm who you are. A new personal account must first run a closed test with a group of testers; the Play Console shows how many and for how long.
2. Install Android Studio on the laptop. In its SDK Manager install the newest Android SDK platform, build tools, command-line tools and NDK that Godot's page "Exporting for Android" asks for.
3. In Godot: Editor Settings, Export, Android: choose the SDK and Java folders. Then Project, Install Android Build Template.
4. Make your own key and keep two copies in safe places. Without it you can't update the app. Never put it in this folder or on GitHub.

   `keytool -v -genkey -keystore open-world.keystore -alias openworld -keyalg RSA -keysize 2048 -validity 10000`

## Every release
1. Project, Export, Android:
   - Gradle Build: Use Gradle Build on, Export Format "Export Android App Bundle"
   - Target SDK: the number the Play Console asks for
   - Package, Unique Name: your own, such as `com.yourname.yourgame`. **It can never change after the first upload.** The test app uses `com.openworld.trial`, so both can be on one phone.
   - Keystore, Release: your key, its alias and password
   - Version Code: one higher than last time
2. Export without "Export With Debug" to `export/open-world.aab`.
3. The store limits how big the first download may be. If the Play Console refuses the file, move `places/` into an asset pack (Play Asset Delivery).
4. Play Console: create the app, upload to "Internal testing" first, install it from there and play it.
5. Fill in the store page, age rating and data safety from `listing.md`. Put `privacy.md` on any public web page, with your contact address in it, and give its link.
6. When testers are happy, send it for review.

## Before the first release
- Play the whole story on at least two real phones, one of them cheap.
- Choose the final name.
- Keep the Credits page in the game: the sports car's licence requires it.

## iPhone
It needs a Mac with Xcode and an Apple developer account (yearly fee). Add an "iOS" preset in Godot's export window; the game itself needs no changes that we know of, but nobody has tried it on an iPhone.
